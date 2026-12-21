import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Image, Platform, View } from 'react-native';
import { router } from 'expo-router';
import { Action } from '../common/JourneyScreen';
import Text from '../common/ReadableText';
import { utilityStyles as s } from '../common/utilityStyles';
import { ApiError, apiGet, apiPost } from '../../services/http';

const path = '/ai/try-on/photo';
type Outfit = { garmentId: string; referenceUrl: string };

export function usePhotoTryOnOutfits() {
  const [outfits, setOutfits] = useState<Outfit[]>([]);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    const controller = new AbortController();
    apiGet<{ outfits: Outfit[] }>(path + '/outfits', undefined, { signal: controller.signal })
      .then(result => { if (!controller.signal.aborted) setOutfits(result.outfits); })
      .catch(() => {})
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, []);
  return { outfits, loading };
}

export function PhotoForm({ outfit }: { outfit: Outfit }) {
  const [open, setOpen] = useState(false);
  const [photo, setPhoto] = useState('');
  const [result, setResult] = useState('');
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [signIn, setSignIn] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const request = useRef<AbortController | null>(null);
  const picking = useRef(false);

  useEffect(() => () => request.current?.abort(), []);

  async function choose(file?: File) {
    if (picking.current) return;
    picking.current = true;
    setBusy(true);
    setError('');
    setSignIn(false);
    try {
      let selected: string;
      if (file) {
        const { importJournalPhoto } = await import('../../lib/journalPhoto');
        selected = (await importJournalPhoto(file)).dataUrl;
      } else {
        const picker = await import('expo-image-picker');
        const picked = await picker.launchImageLibraryAsync({ mediaTypes: ['images'], exif: false });
        const asset = picked.assets?.[0];
        if (!asset) return;
        const { prepareMonumentPhoto } = await import('../../lib/monumentPhoto');
        selected = 'data:image/jpeg;base64,' + await prepareMonumentPhoto(asset);
      }
      setPhoto(selected);
      setResult('');
      setConsent(false);
    } catch {
      setError('Could not read this photo. Choose a different image.');
    } finally {
      picking.current = false;
      setBusy(false);
    }
  }

  async function generate() {
    if (!photo || request.current || picking.current) return;
    const controller = new AbortController();
    request.current = controller;
    setBusy(true);
    setConsent(false);
    setError('');
    setSignIn(false);
    setResult('');
    try {
      const response = await apiPost<{ image: string }>(path, {
        garmentId: outfit.garmentId, photo, consent: true,
      }, { signal: controller.signal, timeoutMs: 55_000 });
      if (!controller.signal.aborted) setResult(response.image);
    } catch (err) {
      if (controller.signal.aborted) return;
      const status = err instanceof ApiError ? err.status : 0;
      setSignIn(status === 401);
      setError(status === 401 ? 'Sign in to generate a preview.'
        : status === 429 ? 'Daily try-on limit reached. Try again tomorrow.'
        : status === 400 ? 'Choose a clear photo at least 256 pixels on each side.'
        : 'Could not generate the preview. Try again.');
    } finally {
      if (request.current === controller) {
        request.current = null;
        setBusy(false);
      }
    }
  }

  function remove() {
    request.current?.abort();
    request.current = null;
    setBusy(false);
    setConsent(false);
    setPhoto('');
    setResult('');
    setError('');
    setSignIn(false);
  }

  async function save() {
    try {
      if (Platform.OS === 'web') {
        const link = document.createElement('a');
        link.href = result;
        link.download = 'aaroh-outfit-preview.jpg';
        link.click();
        return;
      }
      const { File: CacheFile, Paths } = await import('expo-file-system');
      const { shareAsync } = await import('expo-sharing');
      const file = new CacheFile(Paths.cache, `aaroh-outfit-preview-${Date.now()}.jpg`);
      try {
        file.write(result.split(',')[1], { encoding: 'base64' });
        await shareAsync(file.uri, { mimeType: 'image/jpeg' });
      } finally {
        if (file.exists) file.delete();
      }
    } catch {
      setError('Could not save the preview.');
    }
  }

  if (!open) return <Action variant="primary" title="Try it on" onPress={() => setOpen(true)} />;

  return (
    <View style={s.panel}>
      {!result && <Text style={s.muted}>Choose a clear, front-facing, full-body photo.</Text>}
      {Platform.OS === 'web' && <input ref={input} type="file" accept="image/jpeg,image/png,image/webp"
        aria-label="Choose try-on photo" style={{ display: 'none' }}
        onChange={event => {
          const file = event.currentTarget.files?.[0];
          event.currentTarget.value = '';
          if (file) void choose(file);
        }} />}
      <Action variant={photo ? "secondary" : "primary"} title={photo ? 'Change photo' : 'Choose photo'} disabled={busy}
        onPress={() => Platform.OS === 'web' ? input.current?.click() : void choose()} />
      {!!photo && (
        <>
          <View style={{ flexDirection: 'row', gap: 12 }}>
            <View style={{ flex: 1 }}>
              <Text style={s.muted}>Your photo</Text>
              <Image source={{ uri: photo }} accessibilityLabel="Your original photo" style={{ width: '100%', height: 220 }} resizeMode="contain" />
            </View>
            {!!result && <View style={{ flex: 1 }}>
              <Text style={s.heading}>AI outfit preview</Text>
              <Image source={{ uri: result }} accessibilityLabel="AI outfit preview" style={{ width: '100%', height: 220 }} resizeMode="contain" />
              <Text style={s.muted}>For style preview only. This image cannot predict fit or size.</Text>
            </View>}
          </View>
          <Action title="Remove photos" disabled={picking.current} onPress={remove} />
          {!!result && <Action variant="primary" title="Save image" onPress={() => void save()} />}
          {!result && !consent && !signIn && <Action title={error ? 'Try again' : 'Generate preview'} disabled={busy} onPress={() => setConsent(true)} />}
          {consent && <View style={{ gap: 8 }}>
            <Text style={s.muted}>Generating sends your photo to OpenRouter and its image provider for processing. Use a photo you have permission to share.</Text>
            <Action variant="primary" title="Agree and generate" disabled={busy} onPress={() => void generate()} />
            <Action title="Cancel upload" onPress={() => setConsent(false)} />
          </View>}
        </>
      )}
      {busy && <View accessibilityLiveRegion="polite"><ActivityIndicator /><Text style={s.muted}>{photo && request.current ? 'Generating preview…' : 'Preparing photo…'}</Text></View>}
      {signIn && <Action title="Sign in" onPress={() => router.push("/login")} />}
      {!!error && <View accessibilityLiveRegion="polite"><Text style={s.muted}>{error}</Text></View>}
    </View>
  );
}
