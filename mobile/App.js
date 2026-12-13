import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StatusBar, StyleSheet, Text, TextInput, View } from 'react-native';
import { Account, clearSession } from './Account.js';
import { normalizeServerUrl, checkServer } from './server.js';

const storageKey = 'area.serverUrl';

export default function App() {
  const [serverUrl, setServerUrl] = useState('');
  const [showSettings, setShowSettings] = useState(true);
  const [address, setAddress] = useState('');
  const [busy, setBusy] = useState(true);
  const [feedback, setFeedback] = useState(null);

  useEffect(() => {
    async function loadAddress() {
      try {
        const saved = normalizeServerUrl((await AsyncStorage.getItem(storageKey)) ?? '') ?? '';
        setAddress(saved);
        setServerUrl(saved);
        setShowSettings(!saved);
      } catch {
        setFeedback({ error: true, text: 'Could not load the saved address.' });
      } finally {
        setBusy(false);
      }
    }

    loadAddress();
  }, []);

  async function saveAndTest() {
    const nextUrl = normalizeServerUrl(address);
    if (!nextUrl) {
      setFeedback({
        error: true,
        text: 'Enter a valid server URL starting with http:// or https://.',
      });
      return;
    }

    setBusy(true);
    setFeedback({ error: false, text: 'Testing connection…' });

    try {
      if (nextUrl !== serverUrl) await clearSession();
      await AsyncStorage.setItem(storageKey, nextUrl);
      setServerUrl(nextUrl);
      setAddress(nextUrl);
    } catch {
      setFeedback({ error: true, text: 'Could not save the server address.' });
      setBusy(false);
      return;
    }

    try {
      await checkServer(nextUrl);
      setFeedback({ error: false, text: 'Address saved. Server is reachable.' });
    } catch (error) {
      setFeedback({ error: true, text: `Address saved. ${error.message}` });
    } finally {
      setBusy(false);
    }
  }

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
    >
      <StatusBar barStyle="dark-content" />
      <Text style={styles.brand}>AREA</Text>
      {showSettings ? (
        <View style={styles.card}>
          <Text accessibilityRole="header" style={styles.title}>
            Server settings
          </Text>
          <Text style={styles.label}>Server URL</Text>
          <TextInput
            accessibilityLabel="Server URL"
            autoCapitalize="none"
            autoCorrect={false}
            editable={!busy}
            keyboardType="url"
            onChangeText={(text) => {
              setAddress(text);
              setFeedback(null);
            }}
            placeholder="http://192.168.1.10:8080"
            placeholderTextColor="#475569"
            style={styles.input}
            value={address}
          />
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ disabled: busy, busy }}
            disabled={busy}
            onPress={saveAndTest}
            style={[styles.button, busy && styles.disabled]}
          >
            <Text style={styles.buttonText}>Save and test connection</Text>
          </Pressable>
          {feedback && (
            <Text
              accessibilityLiveRegion="polite"
              style={[styles.feedback, feedback.error && styles.error]}
            >
              {feedback.text}
            </Text>
          )}
          {serverUrl && (
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ disabled: busy }}
              disabled={busy}
              onPress={() => setShowSettings(false)}
              style={styles.link}
            >
              <Text style={styles.linkText}>Continue</Text>
            </Pressable>
          )}
        </View>
      ) : (
        <Account
          key={serverUrl}
          serverUrl={serverUrl}
          styles={styles}
          openSettings={() => {
            setAddress(serverUrl);
            setFeedback(null);
            setShowSettings(true);
          }}
        />
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#f1f5f9' },
  content: {
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: (StatusBar.currentHeight ?? 0) + 32,
    paddingBottom: 32,
  },
  brand: { width: '100%', maxWidth: 480, color: '#183459', fontSize: 28, fontWeight: '700' },
  card: {
    width: '100%',
    maxWidth: 480,
    marginTop: 16,
    padding: 20,
    backgroundColor: '#ffffff',
    borderColor: '#cbd5e1',
    borderWidth: 1,
    borderRadius: 16,
  },
  title: { color: '#0f172a', fontSize: 24, fontWeight: '700', marginBottom: 24 },
  label: { color: '#0f172a', fontSize: 16, fontWeight: '600', marginBottom: 8 },
  input: {
    color: '#0f172a',
    fontSize: 16,
    minHeight: 48,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: '#64748b',
    borderRadius: 8,
  },
  button: {
    marginTop: 16,
    minHeight: 48,
    justifyContent: 'center',
    backgroundColor: '#183459',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  disabled: { opacity: 0.65 },
  buttonText: { color: '#ffffff', fontSize: 16, fontWeight: '600', textAlign: 'center' },
  field: { marginBottom: 12 },
  link: { minHeight: 48, justifyContent: 'center', marginTop: 8 },
  linkText: { color: '#183459', fontSize: 16, fontWeight: '600', textAlign: 'center' },
  feedback: { marginTop: 12, color: '#14532d', fontSize: 16 },
  error: { color: '#991b1b' },
});
