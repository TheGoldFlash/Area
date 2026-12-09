import * as SecureStore from 'expo-secure-store';
import { useEffect, useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';
import { authRequest } from './server.js';

const sessionKey = 'area.authSession';

export function clearSession() {
  return SecureStore.deleteItemAsync(sessionKey);
}

export function Account({ serverUrl, styles, openSettings }) {
  const [registering, setRegistering] = useState(false);
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [user, setUser] = useState(null);
  const [busy, setBusy] = useState(true);
  const [feedback, setFeedback] = useState(null);

  useEffect(() => {
    let active = true;
    async function restoreSession() {
      try {
        const saved = await SecureStore.getItemAsync(sessionKey);
        const session = saved ? JSON.parse(saved) : null;
        if (session?.serverUrl !== serverUrl || !session.token) return;
        const account = await authRequest(serverUrl, '/me', { token: session.token });
        if (active) setUser(account);
      } catch (error) {
        if (!active) return;
        if (error.status === 401) {
          await clearSession().catch(() => {});
          if (active) setFeedback({ error: false, text: 'Session expired. Log in again.' });
        } else {
          setFeedback({ error: true, text: 'Could not restore the session. Log in to retry.' });
        }
      } finally {
        if (active) setBusy(false);
      }
    }

    restoreSession();
    return () => {
      active = false;
    };
  }, [serverUrl]);

  async function submit() {
    setBusy(true);
    setFeedback(null);
    const credentials = { email: email.trim(), password };

    try {
      if (registering) {
        await authRequest(serverUrl, '/auth/register', {
          body: { ...credentials, username: username.trim() },
        });
        setRegistering(false);
        setFeedback({ error: false, text: 'Account created. You can now log in.' });
      } else {
        const session = await authRequest(serverUrl, '/auth/login', { body: credentials });
        if (typeof session.token !== 'string' || !session.token || !session.user?.username) {
          throw new Error('The server returned an invalid session.');
        }
        await SecureStore.setItemAsync(
          sessionKey,
          JSON.stringify({ serverUrl, token: session.token }),
        );
        setUser(session.user);
      }
      setPassword('');
    } catch (error) {
      setFeedback({ error: true, text: error.message });
    } finally {
      setBusy(false);
    }
  }

  async function logout() {
    setBusy(true);
    setFeedback(null);
    try {
      await clearSession();
      setUser(null);
    } catch {
      setFeedback({ error: true, text: 'Could not delete the saved session. Try again.' });
    } finally {
      setBusy(false);
    }
  }

  const title = user ? 'Your account' : registering ? 'Create account' : 'Log in';
  const disabled =
    busy || (!user && (!email.trim() || !password || (registering && !username.trim())));

  return (
    <View style={styles.card}>
      <Text accessibilityRole="header" style={styles.title}>
        {title}
      </Text>
      {user ? (
        <Text style={styles.label}>{user.username}</Text>
      ) : (
        <>
          {registering && (
            <AccountInput
              styles={styles}
              label="Username"
              value={username}
              onChangeText={setUsername}
              editable={!busy}
              maxLength={50}
            />
          )}
          <AccountInput
            styles={styles}
            label="Email"
            value={email}
            onChangeText={setEmail}
            editable={!busy}
            keyboardType="email-address"
            maxLength={255}
          />
          <AccountInput
            styles={styles}
            label="Password"
            value={password}
            onChangeText={setPassword}
            editable={!busy}
            secureTextEntry
            maxLength={128}
          />
        </>
      )}
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ disabled, busy }}
        disabled={disabled}
        onPress={user ? logout : submit}
        style={[styles.button, disabled && styles.disabled]}
      >
        <Text style={styles.buttonText}>{busy ? 'Please wait…' : user ? 'Log out' : title}</Text>
      </Pressable>
      {feedback && (
        <Text
          accessibilityLiveRegion="polite"
          style={[styles.feedback, feedback.error && styles.error]}
        >
          {feedback.text}
        </Text>
      )}
      {!user && (
        <Pressable
          accessibilityRole="button"
          disabled={busy}
          onPress={() => {
            setRegistering(!registering);
            setPassword('');
            setFeedback(null);
          }}
          style={styles.link}
        >
          <Text style={styles.linkText}>
            {registering ? 'Back to log in' : 'Create an account'}
          </Text>
        </Pressable>
      )}
      <Pressable
        accessibilityRole="button"
        disabled={busy}
        onPress={openSettings}
        style={styles.link}
      >
        <Text style={styles.linkText}>Server settings</Text>
      </Pressable>
    </View>
  );
}

function AccountInput({ styles, label, ...props }) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        autoCapitalize="none"
        autoCorrect={false}
        style={styles.input}
        {...props}
      />
    </View>
  );
}
