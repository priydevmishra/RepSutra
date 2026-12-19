import { describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { NumberStepper } from '../src/ui/NumberStepper.tsx';

function Harness({ onChange }: { onChange?: (v: number) => void }) {
  const [v, setV] = useState(20);
  return (
    <NumberStepper
      label="weight"
      step={2.5}
      min={0}
      max={30}
      value={v}
      onChange={(x) => {
        setV(x);
        onChange?.(x);
      }}
    />
  );
}

describe('NumberStepper', () => {
  it('steps up and down', () => {
    render(<Harness />);
    const input = screen.getByRole('textbox', { name: 'weight' }) as HTMLInputElement;
    fireEvent.pointerDown(screen.getByLabelText('Increase weight'));
    fireEvent.pointerUp(screen.getByLabelText('Increase weight'));
    expect(input.value).toBe('22.5');
    fireEvent.pointerDown(screen.getByLabelText('Decrease weight'));
    fireEvent.pointerUp(screen.getByLabelText('Decrease weight'));
    expect(input.value).toBe('20');
  });

  it('clamps to max and accepts typed values', () => {
    const spy = vi.fn();
    render(<Harness onChange={spy} />);
    const input = screen.getByRole('textbox', { name: 'weight' }) as HTMLInputElement;
    fireEvent.change(input, { target: { value: '99' } });
    fireEvent.blur(input);
    expect(spy).toHaveBeenLastCalledWith(30);
    fireEvent.change(input, { target: { value: '12,5' } });
    fireEvent.blur(input);
    expect(spy).toHaveBeenLastCalledWith(12.5);
  });

  it('repeats on long press', () => {
    vi.useFakeTimers();
    render(<Harness />);
    const btn = screen.getByLabelText('Decrease weight');
    fireEvent.pointerDown(btn);
    act(() => vi.advanceTimersByTime(400 + 320 + 256));
    fireEvent.pointerUp(btn);
    vi.useRealTimers();
    expect((screen.getByRole('textbox', { name: 'weight' }) as HTMLInputElement).value).toBe('10');
  });
});
