import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Mock } from 'vitest';
import { rooms } from '../rooms';
import RoomList from './RoomList';

// Die Funktion, die RoomList für den Klick auf einen Raum bekommt.
type SelectHandler = (roomId: string) => void;

// Die Raumliste links (Spezifikation 4.2): oben der Name der App und der eigene Name, darunter die
// 8 Räume. Der offene ist hervorgehoben, ein Klick auf einen anderen meldet dessen UUID.
describe('RoomList', () => {
  let onSelectRoom: Mock<SelectHandler>;

  // Baut vor jedem Test die Liste neu, mit dem ersten Raum als offenem Raum.
  beforeEach(() => {
    onSelectRoom = vi.fn<SelectHandler>();
    render(<RoomList senderName="Jake" openRoomId={rooms[0].id} onSelectRoom={onSelectRoom} />);
  });

  // Oben stehen der Name der App und der eigene Name.
  it('shows the app name and the own name', () => {
    expect(screen.getByText('Gadu Chat')).toBeInTheDocument();
    expect(screen.getByText('Jake')).toBeInTheDocument();
  });

  // Es sind genau 8 Räume, in der Reihenfolge der festen Liste.
  it('shows the 8 rooms in the order of the fixed list', () => {
    const buttons = screen.getAllByRole('button');

    expect(buttons).toHaveLength(8);
    expect(buttons[0]).toHaveTextContent('Allgemein');
    expect(buttons[1]).toHaveTextContent('Gaming');
    expect(buttons[2]).toHaveTextContent('Musik');
    expect(buttons[3]).toHaveTextContent('Arbeit');
    expect(buttons[4]).toHaveTextContent('Sport');
    expect(buttons[5]).toHaveTextContent('Filme');
    expect(buttons[6]).toHaveTextContent('Random');
    expect(buttons[7]).toHaveTextContent('Coding');
  });

  // Der offene Raum ist hervorgehoben, alle anderen nicht.
  it('highlights only the open room', () => {
    expect(screen.getByRole('button', { name: 'Allgemein' })).toHaveAttribute('aria-current', 'true');
    expect(screen.getByRole('button', { name: 'Gaming' })).not.toHaveAttribute('aria-current');
    expect(screen.getByRole('button', { name: 'Coding' })).not.toHaveAttribute('aria-current');
  });

  // Ein Klick auf einen Raum meldet dessen UUID.
  it('reports the id of the clicked room', () => {
    fireEvent.click(screen.getByRole('button', { name: 'Musik' }));

    expect(onSelectRoom).toHaveBeenCalledTimes(1);
    expect(onSelectRoom).toHaveBeenCalledWith('00000000-0000-4000-8000-000000000003');
  });
});
