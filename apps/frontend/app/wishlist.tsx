import { useAppLanguage } from "../providers/AppLanguageProvider";
import { requestLocationAccess } from "../lib/deviceAccess";
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import * as Location from 'expo-location';
import { validCoordinates } from '@aaroh/shared';
import Text from '../components/common/ReadableText';
import JourneyScreen, { Action, guideStyles as s } from '../components/common/JourneyScreen';
import IndiaMap from '../components/map/IndiaMap';
import SavedCard, { Field } from '../components/wishlist/SavedCard';
import { useAppAuth } from '../providers/authContext';
import { CURATED_BY_ID } from '../constants/curatedMedia';
import { useWishlist, retryWishlist } from '../stores/wishlistStore';
import { collections, rediscover, type Group } from '../lib/wishlist/collection';
import { useCollection } from '../lib/wishlist/useCollection';
import { useCatalog, useUpcoming } from '../lib/wishlist/useCatalog';
import { currentFix, type LocationFix } from '../lib/tripCompanion';

export default function WishlistScreen() {
  const auth = useAppAuth();
  const user = auth.isLoaded && auth.isSignedIn ? auth.userId : null;
  return <WishlistSession key={user ?? 'guest'} user={user} />;
}

function WishlistSession({ user }: { user: string | null }) {
  const [account, setAccount] = useState(false);
  return <LibraryScreen key={String(account)} owner={account ? user : null} user={user}
    switchScope={() => setAccount(!account)} />;
}

function LibraryScreen({ owner, user, switchScope }: {
  owner: string | null; user: string | null; switchScope: () => void;
}) {
  const { t } = useAppLanguage();
  const device = useWishlist();
  const list = useCollection(owner);
  const catalog = useCatalog(list.entries, owner);
  const trips = useUpcoming(user);
  const [query, setQuery] = useState('');
  const [group, setGroup] = useState<Group>('City');
  const [alphabetical, setAlphabetical] = useState(false);
  const [map, setMap] = useState(false);
  const [region, setRegion] = useState<string | null>(null);
  const [fix, setFix] = useState<LocationFix | null>(null);
  const [locationStatus, setLocationStatus] = useState('');
  const [now, setNow] = useState(Date.now);
  const [confirmed, setConfirmed] = useState(false);
  const [ideasOnly, setIdeasOnly] = useState(false);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 30000);
    return () => clearInterval(timer);
  }, []);

  async function locate() {
    setFix(null);
    setLocationStatus('Finding your location…');
    try {
      const permission = await requestLocationAccess();
      if (!permission.granted) {
        setLocationStatus('Location is off. Search by city or enable location and retry.');
        return;
      }
      const { coords, timestamp } = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      setFix({ lat: coords.latitude, lng: coords.longitude, accuracy: coords.accuracy, timestamp });
      setNow(Date.now());
      setLocationStatus('');
    } catch {
      setLocationStatus('Location unavailable. Search by city or retry.');
    }
  }

  const reasons = rediscover(catalog.items, trips.data ?? [], fix, now);
  const groups = collections(catalog.items.filter(i => !ideasOnly || reasons.has(i.entry.id)), group, query, alphabetical);
  const markers = groups.flatMap(([, rows]) => rows.flatMap(({ place }) => place && validCoordinates(place)
    ? [{ id: place.id, name: place.name, lat: place.lat, lng: place.lng }] : []));
  const ready = !!list.library && (!!owner || (device.loaded && !device.error));
  const locked = list.busy || !!list.conflict;
  return <JourneyScreen light parent="/profile" title={t("screenSavedPlaces")}
    intro={owner ? t("screenPrivateAccountCopySyncToSendEdits")
      : t("screenSavedOnThisDeviceAnyoneUsingThis")}>
    {user && <Action title={owner ? t("screenShowDeviceSaves") : t("screenOpenAccountCollection")} disabled={list.busy} onPress={switchScope} />}
    {!owner && device.error && <>
      <Text accessibilityRole="alert" style={s.body}>{device.error}</Text>
      <Action title={t("screenRetryDeviceStorage")} onPress={retryWishlist} />
    </>}
    {!!list.error && <>
      <Text accessibilityRole="alert" style={s.body}>{list.error}</Text>
      {!list.library && <Action title={t("retry")} onPress={list.retry} />}
    </>}
    {!ready && !list.error && !device.error && <Text style={s.body}>{t("screenLoadingSavedPlaces")}</Text>}
    {owner && list.library && <View style={s.group}>
      {list.conflict ? <>
        <Text style={s.heading}>{t("screenAnotherDeviceChangedThisCollection")}</Text>
        <Text style={s.body}>{t("screenChooseWhichFullCollectionToKeepThe")}</Text>
        {list.conflict.entries.map(remote => {
          const local = catalog.items.find(i => i.entry.id === remote.id);
          const name = local?.place?.name ?? CURATED_BY_ID.get(remote.id)?.place ?? remote.id;
          const details = [remote.theme, remote.trip, remote.date, remote.note,
            remote.visited && 'Visited', remote.dismissed && 'Suggestions off'].filter(Boolean);
          return <Text key={remote.id} style={s.secondary}>
            Account · {[name, ...details].join(' · ')}
          </Text>;
        })}
        <Action title={`Keep account copy (${list.conflict.entries.length})`} disabled={list.busy} onPress={list.keepRemote} />
        <Action title={`Replace account with my edits (${list.entries.length})`} disabled={list.busy} onPress={list.keepLocal} />
      </> : <>
        <Text style={s.secondary}>{list.library.pending ? t("screenChangesWaitingToSync") : t("screenImportOnlyAfterCheckingYourAccount")}</Text>
        <Action title={t("screenSyncAccount")} variant="primary" disabled={locked} onPress={async () => {
          if (await list.refresh()) setConfirmed(true);
        }} />
        {confirmed && !list.library.pending && !device.error && !!device.ids.length && <>
          <Text style={s.body}>{t("screenImportIncludesDeviceNotesVisitDatesAnd")}</Text>
          <Action title={`Import device saves (${device.ids.length})`} disabled={locked} onPress={list.importDevice} />
        </>}
      </>}
    </View>}
    {list.undo && <Action title={t("screenUndoRemoval")} disabled={locked} onPress={list.restore} />}
    {ready && !list.entries.length && <Text style={s.body}>{owner
      ? t("screenSyncToLoadSavedPlacesOrImport")
      : t("screenSaveAPlaceFromItsDetailsPage")}</Text>}
    {ready && !!list.entries.length && <>
      <Field label={t("screenSearchPlacesNotesAndCollections")} value={query} change={setQuery} />
      <View style={s.row}>
        {(['City', 'Trip', 'Theme'] as const).map(name => <Action key={name} title={name}
          variant={group === name ? 'primary' : 'secondary'} onPress={() => setGroup(name)} />)}
      </View>
      <View style={s.row}>
        <Action title={alphabetical ? t("screenNewestFirst") : t("screenSortAZ")} onPress={() => setAlphabetical(!alphabetical)} />
        <Action title={map ? t("screenHideMap") : t("screenShowMap")} onPress={() => setMap(!map)} />
        <Action title={t("screenNearMe")} disabled={locationStatus === 'Finding your location…'} onPress={locate} />
        {(!!reasons.size || ideasOnly) && <Action title={ideasOnly ? t("screenShowAllSaves") : `Rediscover (${reasons.size})`}
          onPress={() => setIdeasOnly(!ideasOnly)} />}
      </View>
      {!!locationStatus && <Text accessibilityLiveRegion="polite" style={s.body}>{locationStatus}</Text>}
      {fix && <Text style={s.secondary}>{currentFix(fix, now) ? t("screenNearbySuggestionsUseA10KmRadius") : t("screenTapNearMeToRefreshYourLocation")}</Text>}
      {catalog.error && <View style={s.group}>
        <Text style={s.body}>Catalog unavailable. {catalog.fetched ? 'Last checked ' + new Date(catalog.fetched).toLocaleString() : t("screenShowingDeviceDetailsOnly")}</Text>
        <Action title={t("screenRetryCatalog")} onPress={catalog.refetch} />
      </View>}
      {catalog.failed && <Text style={s.body}>{t("screenCatalogDetailsMayBeUnavailableOffline")}</Text>}
      {map && <View style={s.group}>
        <Text style={s.secondary}>{markers.length} mapped · Places without coordinates remain in the list.</Text>
        {!!markers.length && <IndiaMap selected={region} onSelect={setRegion} zoomToSelected={!!region}
          markers={markers} onMarkerPress={({ id }) => router.push({ pathname: '/destination/[id]', params: { id } })} />}
        {region && <Action title={t("screenAllIndia")} onPress={() => setRegion(null)} />}
      </View>}
      {!groups.length && <Action title={t("screenNoMatchesShowAll")} onPress={() => { setQuery(''); setIdeasOnly(false); }} />}
      {groups.map(([name, rows]) => <View key={name} style={s.group}>
        <Text style={s.heading} accessibilityRole="header">{name} · {rows.length}</Text>
        <View style={s.row}>
          {rows.map(item => <SavedCard key={item.entry.id} item={item} reasons={reasons.get(item.entry.id)}
            account={!!owner} busy={locked} save={list.save} remove={() => list.remove(item.entry)} />)}
        </View>
      </View>)}
    </>}
    <Action title={t("screenDiscoverMorePlaces")} onPress={() => router.push('/states')} />
  </JourneyScreen>;
}
