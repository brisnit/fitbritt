import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { Button, Field, Page, Txt } from '../components/ui';
import { checkName, loadProfile, saveProfile, sendCode, validEmail, verifyCode, type Account } from '../services/cloud/account';
import { CLOUD } from '../services/cloud/config';
import { useApp } from '../state/app';
import { useCloud } from '../state/cloud';
import * as sel from '../state/selectors';
import { space } from '../theme';

const WAIT = 60;

/** Passwordless: an email, then the six-digit code from it. Codes work inside the installed app, where links can't. */
export default function SignIn() {
  const router = useRouter();
  const { s } = useApp();
  const cloud = useCloud();
  const [step, setStep] = useState<'email' | 'code' | 'name'>('email');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [name, setName] = useState(sel.profile(s).firstName);
  const [account, setAccount] = useState<Account | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [sentAt, setSentAt] = useState(0);
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t); }, []);
  const wait = Math.max(0, WAIT - Math.floor((now - sentAt) / 1000));

  const work = async (task: () => Promise<void>) => {
    setBusy(true); setError(null);
    try { await task(); } catch (e) { setError(e instanceof Error ? e.message : 'Something went wrong.'); } finally { setBusy(false); }
  };
  const send = () => work(async () => {
    if (!validEmail(email)) throw new Error('Check that email address.');
    await sendCode(email);
    setSentAt(Date.now()); setCode(''); setStep('code');
  });
  const finish = async () => { await cloud.refresh(); router.replace('/account'); };
  const verify = () => work(async () => {
    const a = await verifyCode(email, code);
    setAccount(a);
    if (await loadProfile(a.id)) await finish(); else setStep('name');
  });
  const saveName = () => work(async () => {
    const problem = checkName(name);
    if (problem) throw new Error(problem);
    await saveProfile(account!.id, { displayName: name });
    await finish();
  });

  if (!CLOUD) return <Page modal title="Accounts"><Txt color="muted" style={{ marginTop: space.l }}>Accounts aren’t available in this version of FitBritt.</Txt></Page>;

  if (step === 'name') {
    return (
      <Page modal title="What should we call you?" subtitle="This is the only thing a Gym Ratz partner sees about you, until you choose to share more." footer={<Button title={busy ? 'Saving…' : 'Continue'} disabled={busy} onPress={saveName} />}>
        <View style={{ marginTop: space.xl }}>
          <Field label="Display name" value={name} onChangeText={(t) => { setName(t); setError(null); }} autoCapitalize="words" autoComplete="name" textContentType="nickname" maxLength={40} error={error} returnKeyType="done" onSubmitEditing={saveName} autoFocus />
        </View>
      </Page>
    );
  }

  if (step === 'code') {
    return (
      <Page modal title="Check your email" subtitle={`We sent a six-digit code to ${email.trim()}. It works once and expires in 10 minutes.`} footer={
        <>
          <Button title={busy ? 'Checking…' : 'Sign in'} disabled={busy || code.replace(/\D/g, '').length !== 6} onPress={verify} />
          <Button kind="quiet" title={wait ? `Send a new code in ${wait}s` : 'Send a new code'} disabled={busy || wait > 0} onPress={send} />
        </>
      }>
        <View style={{ marginTop: space.xl, gap: space.l }}>
          <Field label="Code" value={code} onChangeText={(t) => { setCode(t.replace(/[^\d]/g, '').slice(0, 6)); setError(null); }} keyboardType="number-pad"
            autoComplete="one-time-code" textContentType="oneTimeCode" maxLength={6} error={error} returnKeyType="go" onSubmitEditing={verify} autoFocus
            style={{ letterSpacing: 8, fontSize: 26 }} />
          <Button kind="secondary" title="Use a different email" onPress={() => { setStep('email'); setError(null); }} />
          <Txt v="small" color="muted">Not there? Look in junk or spam. The email comes from FitBritt.</Txt>
        </View>
      </Page>
    );
  }

  return (
    <Page modal title="Sign in" subtitle="No password. We’ll email you a code. A new email address creates a new account." footer={<Button title={busy ? 'Sending…' : 'Email me a code'} disabled={busy} onPress={send} />}>
      <View style={{ marginTop: space.xl, gap: space.l }}>
        <Field label="Email" value={email} onChangeText={(t) => { setEmail(t); setError(null); }} keyboardType="email-address" autoCapitalize="none" autoCorrect={false}
          autoComplete="email" textContentType="emailAddress" error={error} returnKeyType="send" onSubmitEditing={send} autoFocus />
        <Txt v="small" color="muted">Your email is used only to sign you in. It’s never shown to anyone, and nobody can look you up by it.</Txt>
      </View>
    </Page>
  );
}
