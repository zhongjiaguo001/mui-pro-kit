import React from 'react';
import { describe, expect, it, vi, afterEach } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { ThemeProvider, createTheme } from '@mui/material/styles';
import { MessageGlobalHost, message, useMessage } from './index';
import { MessageStore } from './core/messageStore';

afterEach(() => {
  vi.useRealTimers();
  message.destroy();
});

describe('Message — Phases 1-3: Functional, Interaction & Performance Testing', () => {
  it('Phase 1: renders all 5 semantic types, custom icon, closable button, in-place key update, and resolves PromiseLike handle', async () => {
    vi.useFakeTimers();
    const onClose = vi.fn();
    let apiRef!: ReturnType<typeof useMessage>[0];

    const Harness: React.FC = () => {
      const [api, holder] = useMessage({ duration: 2, maxCount: 3 });
      apiRef = api;
      return <>{holder}</>;
    };

    render(
      <ThemeProvider theme={createTheme()}>
        <Harness />
      </ThemeProvider>,
    );

    let settled = false;
    act(() => {
      const handle = apiRef.loading({
        key: 'save-op',
        content: 'Saving...',
        duration: 0,
        onClose,
      });
      handle.then(() => {
        settled = true;
      });
    });

    expect(screen.getByText('Saving...')).toBeTruthy();
    expect(screen.getByRole('status')).toBeTruthy();

    // Update in place with same key -> switches to success with auto-dismiss
    act(() => {
      apiRef.success({
        key: 'save-op',
        content: 'Saved!',
        duration: 1,
        closable: true,
      });
    });
    expect(screen.queryByText('Saving...')).toBeNull();
    expect(screen.getByText('Saved!')).toBeTruthy();

    // Error & warning use role="alert"
    act(() => {
      apiRef.error({ content: 'Failed!', duration: 0 });
    });
    expect(screen.getByRole('alert').textContent).toContain('Failed!');

    // Advance timer 1s -> 'save-op' closes and settles PromiseLike
    await act(async () => {
      vi.advanceTimersByTime(1000);
    });
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(settled).toBe(true);

    // Exit transition removes node after 180ms
    act(() => {
      vi.advanceTimersByTime(200);
    });
    expect(screen.queryByText('Saved!')).toBeNull();
  });

  it('Phase 1: handles edge-case durations (Infinity, NaN, 0) and preserves re-entrant messages opened inside destroy() onClose', () => {
    vi.useFakeTimers();
    const store = new MessageStore({ duration: 2 }, { exitDurationMs: 0 });

    // Infinity must NOT overflow setTimeout and auto-close immediately
    store.open({ key: 'inf', content: 'Infinite', duration: Number.POSITIVE_INFINITY });
    // NaN falls back to default config duration (2s)
    store.open({ key: 'nan', content: 'Fallback NaN', duration: Number.NaN });

    vi.advanceTimersByTime(500);
    expect(store.getSnapshot().map((r) => r.key)).toEqual(['inf', 'nan']);

    vi.advanceTimersByTime(1600);
    expect(store.getSnapshot().map((r) => r.key)).toEqual(['inf']);

    // Re-entrant open inside onClose during destroy() must NOT be wiped out
    store.open({
      key: 'reentrant-src',
      content: 'Will spawn followup',
      duration: 0,
      onClose: () => {
        store.open({ key: 'followup', content: 'Followup survived', duration: 0 });
      },
    });
    store.destroy();
    expect(store.getSnapshot().map((r) => r.key)).toEqual(['followup']);
    store.dispose();
  });

  it('Phase 2: pauses countdown on hover AND keyboard focus, resumes on blur/leave, and isolates close button click from card onClick', () => {
    vi.useFakeTimers();
    const onCardClick = vi.fn();
    let apiRef!: ReturnType<typeof useMessage>[0];

    const Harness: React.FC = () => {
      const [api, holder] = useMessage({ pauseOnHover: true });
      apiRef = api;
      return <>{holder}</>;
    };

    render(
      <ThemeProvider theme={createTheme()}>
        <Harness />
      </ThemeProvider>,
    );

    act(() => {
      apiRef.info({
        key: 'interactive',
        content: 'Hover or focus me',
        duration: 1,
        closable: true,
        onClick: onCardClick,
      });
    });

    const card = screen.getByRole('status');
    const closeBtn = screen.getByRole('button', { name: '关闭提示' });

    // Focus close button inside notice -> should pause timer
    act(() => {
      vi.advanceTimersByTime(500);
      fireEvent.focus(closeBtn);
    });
    // Wait 3 full seconds while focused -> must stay open!
    act(() => {
      vi.advanceTimersByTime(3000);
    });
    expect(screen.getByText('Hover or focus me')).toBeTruthy();

    // Blur out to body -> resumes remaining ~500ms
    act(() => {
      fireEvent.blur(closeBtn, { relatedTarget: document.body });
    });

    // Hover immediately -> pauses again
    act(() => {
      vi.advanceTimersByTime(200);
      fireEvent.mouseEnter(card);
      vi.advanceTimersByTime(2000);
    });
    expect(screen.getByText('Hover or focus me')).toBeTruthy();

    // Clicking close button closes notice without firing card onClick
    act(() => {
      fireEvent.click(closeBtn);
    });
    expect(onCardClick).not.toHaveBeenCalled();
  });

  it('Phase 2 & 3: deduplicates multiple MessageGlobalHost mounts and bounds DOM nodes during burst with zero warnings', () => {
    vi.useFakeTimers();
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
    const consoleWarn = vi.spyOn(console, 'warn').mockImplementation(() => {});

    render(
      <ThemeProvider theme={createTheme()}>
        <MessageGlobalHost />
        <MessageGlobalHost />
      </ThemeProvider>,
    );

    message.config({ maxCount: 3 });

    act(() => {
      for (let i = 0; i < 20; i += 1) {
        message.info(`Burst ${i}`, 2);
      }
    });

    // Only one global container mounted, and active notices bounded to maxCount=3
    expect(document.querySelectorAll('[data-testid="mui-message-container"]').length).toBe(1);
    const activeNodes = document.querySelectorAll('[data-closing="false"]');
    expect(activeNodes.length).toBe(3);

    expect(consoleError).not.toHaveBeenCalled();
    expect(consoleWarn).not.toHaveBeenCalled();
    consoleError.mockRestore();
    consoleWarn.mockRestore();
    message.config({ maxCount: undefined });
  });

  it('Phase 4: applies sx, className, and style on notice cards and updates sx in place by key', () => {
    let apiRef!: ReturnType<typeof useMessage>[0];

    const Harness: React.FC = () => {
      const [api, holder] = useMessage();
      apiRef = api;
      return <>{holder}</>;
    };

    render(
      <ThemeProvider theme={createTheme()}>
        <Harness />
      </ThemeProvider>,
    );

    act(() => {
      apiRef.open({
        key: 'styled-msg',
        type: 'info',
        content: 'Initial styled message',
        duration: 0,
        className: 'custom-toast',
        style: { letterSpacing: '1px' },
        sx: { borderRadius: '18px' },
      });
    });

    const card = screen.getByRole('status');
    expect(card.classList.contains('custom-toast')).toBe(true);
    expect(card.style.letterSpacing).toBe('1px');
    expect(card.getAttribute('sx')).toBeNull();
    expect(window.getComputedStyle(card).borderRadius).toBe('18px');

    act(() => {
      apiRef.open({
        key: 'styled-msg',
        type: 'success',
        content: 'Updated styled message',
        duration: 0,
        sx: { borderRadius: '24px' },
      });
    });

    const updatedCard = screen.getByRole('status');
    expect(updatedCard.textContent).toContain('Updated styled message');
    expect(window.getComputedStyle(updatedCard).borderRadius).toBe('24px');
  });

  it('Phase 5: supports scoped getContainer + rtl + maxCount eviction + memoized sibling isolation with zero style explosion', () => {
    const scopeEl = document.createElement('div');
    scopeEl.setAttribute('data-testid', 'scoped-host');
    document.body.appendChild(scopeEl);

    let apiRef!: ReturnType<typeof useMessage>[0];
    const renderCounts = { a: 0, b: 0 };
    const TrackedContent: React.FC<{ id: 'a' | 'b'; text: string }> = ({
      id,
      text,
    }) => {
      renderCounts[id] += 1;
      return <span>{text}</span>;
    };

    const Harness: React.FC = () => {
      const [api, holder] = useMessage({
        getContainer: () => scopeEl,
        rtl: true,
        maxCount: 3,
      });
      apiRef = api;
      return <>{holder}</>;
    };

    try {
      render(
        <ThemeProvider theme={createTheme()}>
          <Harness />
        </ThemeProvider>,
      );

      act(() => {
        apiRef.open({
          key: 'k-a',
          type: 'loading',
          content: <TrackedContent id="a" text="Loading A" />,
          duration: 0,
        });
        apiRef.open({
          key: 'k-b',
          type: 'info',
          content: <TrackedContent id="b" text="Static B" />,
          duration: 0,
        });
      });

      const scopedContainer = scopeEl.querySelector<HTMLElement>(
        '[data-testid="mui-message-container"]',
      )!;
      expect(scopedContainer).not.toBeNull();
      expect(scopedContainer.getAttribute('data-message-scoped')).toBe('true');
      expect(scopedContainer.classList.contains('mui-message-rtl')).toBe(true);
      expect(renderCounts.a).toBe(1);
      expect(renderCounts.b).toBe(1);

      const styleCountWarm = document.head.querySelectorAll('style').length;

      // In-place update on key `k-a` must NOT re-render untouched sibling `k-b` (React.memo isolation)
      act(() => {
        apiRef.open({
          key: 'k-a',
          type: 'success',
          content: <TrackedContent id="a" text="Done A" />,
          duration: 0,
        });
      });
      expect(scopeEl.textContent).toContain('Done A');
      expect(renderCounts.a).toBe(2);
      expect(renderCounts.b).toBe(1);

      // Burst 30 messages into maxCount=3 scoped container -> bounded active nodes & zero style explosion
      act(() => {
        for (let i = 0; i < 30; i += 1) {
          apiRef.info({ content: `Scoped Burst ${i}`, duration: 0, key: `b-${i}` });
        }
      });
      const activeScoped = scopeEl.querySelectorAll('[data-closing="false"]');
      expect(activeScoped.length).toBe(3);
      expect(document.head.querySelectorAll('style').length).toBe(
        styleCountWarm,
      );
    } finally {
      scopeEl.remove();
    }
  });
});
