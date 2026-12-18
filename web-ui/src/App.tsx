import { useState } from 'react';
import ChatScreen from './components/ChatScreen';
import LoginScreen from './components/LoginScreen';
import { getSenderName, setSenderName } from './session';

// Die Wurzel der Seite: zeigt die Anmeldung oder den Chat (Spezifikation 4.1). Steht schon ein
// Name im sessionStorage (Neuladen des Tabs), wird die Anmeldung übersprungen.
export default function App() {
  const [senderName, setSenderNameState] = useState(getSenderName());
  const isLoggedIn = senderName !== '';

  // Merkt sich den Namen im sessionStorage und zeigt danach den Chat.
  function handleLogin(newSenderName: string) {
    setSenderName(newSenderName);
    setSenderNameState(newSenderName);
  }

  if (isLoggedIn) {
    return <ChatScreen />;
  }
  return <LoginScreen onLogin={handleLogin} />;
}
