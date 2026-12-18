import { useState } from 'react';
import type { ChangeEvent, FormEvent } from 'react';

// Der Name darf höchstens so viele Zeichen haben, gezählt mit length (Spezifikation 4.1).
const MAX_NAME_LENGTH = 30;

// Was LoginScreen von aussen braucht: eine Funktion, die den fertigen Namen bekommt.
type LoginScreenProps = {
  onLogin: (senderName: string) => void;
};

// Die Anmeldung: ein Namensfeld und der Knopf «Anmelden». Sie kennt weder sessionStorage noch den
// Chat, sie meldet nur den fertigen Namen. Was damit passiert, entscheidet App.
export default function LoginScreen({ onLogin }: LoginScreenProps) {
  const [name, setName] = useState('');
  const trimmedName = name.trim();
  const isNameEmpty = trimmedName === '';

  // Übernimmt jeden Tastendruck ins Feld.
  function handleNameChange(event: ChangeEvent<HTMLInputElement>) {
    setName(event.target.value);
  }

  // Schickt die Anmeldung ab, ob per Knopf oder per Eingabetaste. Bei leerem Namen tut sie nichts: Der
  // Knopf ist zwar gesperrt, aber die Eingabetaste darf ihn nicht umgehen.
  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isNameEmpty) {
      return;
    }
    onLogin(trimmedName);
  }

  return (
    <main className="login">
      <h1>Gadu Chat</h1>
      <form aria-label="Anmeldung" onSubmit={handleSubmit}>
        <label htmlFor="sender-name">Dein Name:</label>
        <input
          id="sender-name"
          type="text"
          value={name}
          maxLength={MAX_NAME_LENGTH}
          autoFocus
          onChange={handleNameChange}
        />
        <button type="submit" disabled={isNameEmpty}>
          Anmelden
        </button>
      </form>
    </main>
  );
}
