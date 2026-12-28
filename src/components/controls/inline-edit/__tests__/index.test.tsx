import { afterEach, describe, it, expect, vi } from 'vitest';
import { act, cleanup, render, screen, fireEvent } from '@testing-library/react';
import InlineEdit from '../index';

describe('InlineEdit', () => {
  afterEach(cleanup);

  it('follows a new value while not editing (compact field)', () => {
    const { rerender } = render(
      <InlineEdit value="one" onSave={vi.fn()} compact ariaLabel="Name" />,
    );
    expect(screen.getByRole('textbox')).toHaveValue('one');
    rerender(<InlineEdit value="two" onSave={vi.fn()} compact ariaLabel="Name" />);
    expect(screen.getByRole('textbox')).toHaveValue('two');
  });

  it('keeps the draft while editing when the value prop changes', () => {
    const { rerender } = render(<InlineEdit value="one" onSave={vi.fn()} ariaLabel="Name" />);
    fireEvent.click(screen.getByRole('button', { name: 'Edit Name' }));
    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'typed' } });
    rerender(<InlineEdit value="two" onSave={vi.fn()} ariaLabel="Name" />);
    expect(screen.getByRole('textbox')).toHaveValue('typed');
  });

  it('shows the latest value after cancel and after the value changes', () => {
    const { rerender } = render(<InlineEdit value="one" onSave={vi.fn()} ariaLabel="Name" />);
    fireEvent.click(screen.getByRole('button', { name: 'Edit Name' }));
    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'typed' } });
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(screen.getByRole('button', { name: 'Edit Name' })).toHaveTextContent('one');
    rerender(<InlineEdit value="two" onSave={vi.fn()} ariaLabel="Name" />);
    fireEvent.click(screen.getByRole('button', { name: 'Edit Name' }));
    expect(screen.getByRole('textbox')).toHaveValue('two');
  });

  it('returns to the unchanged value after a save the parent did not apply', async () => {
    const onSave = vi.fn().mockResolvedValue(undefined);
    render(<InlineEdit value="one" onSave={onSave} ariaLabel="Name" />);
    fireEvent.click(screen.getByRole('button', { name: 'Edit Name' }));
    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'next' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    const display = await screen.findByRole('button', { name: 'Edit Name' });
    expect(onSave).toHaveBeenCalledWith('next');
    expect(display).toHaveTextContent('one');
    fireEvent.click(display);
    expect(screen.getByRole('textbox')).toHaveValue('one');
  });

  it('returns focus to the edit button after Escape discards an edit', () => {
    render(<InlineEdit value="one" onSave={vi.fn()} ariaLabel="Name" />);
    fireEvent.click(screen.getByRole('button', { name: 'Edit Name' }));
    const input = screen.getByRole('textbox');
    expect(input).toBe(document.activeElement);
    fireEvent.keyDown(input, { key: 'Escape' });
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Edit Name' }));
  });

  it('returns focus to the edit button after Cancel', () => {
    render(<InlineEdit value="one" onSave={vi.fn()} ariaLabel="Name" />);
    fireEvent.click(screen.getByRole('button', { name: 'Edit Name' }));
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Edit Name' }));
  });

  it('returns focus to the edit button after saving', async () => {
    const onSave = vi.fn().mockResolvedValue(undefined);
    render(<InlineEdit value="one" onSave={onSave} ariaLabel="Name" />);
    fireEvent.click(screen.getByRole('button', { name: 'Edit Name' }));
    const input = screen.getByRole('textbox');
    fireEvent.change(input, { target: { value: 'next' } });
    await act(async () => {
      fireEvent.keyDown(input, { key: 'Enter' });
    });
    expect(onSave).toHaveBeenCalledWith('next');
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Edit Name' }));
  });

  it('says why it will not save, keeps editing, and never calls onSave for an invalid value', async () => {
    const onSave = vi.fn().mockResolvedValue(undefined);
    render(
      <InlineEdit
        value="Dana"
        onSave={onSave}
        ariaLabel="first name"
        validate={(v) => (v ? null : 'Enter your first name')}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Edit first name' }));
    fireEvent.change(screen.getByRole('textbox'), { target: { value: '   ' } });
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    });
    expect(onSave).not.toHaveBeenCalled();
    expect(screen.getByRole('alert')).toHaveTextContent('Enter your first name');
    expect(screen.getByRole('textbox')).toHaveAttribute('aria-invalid', 'true');

    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'Dee' } });
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });
});
