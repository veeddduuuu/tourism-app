import { useCallback, useState } from "react";
import { ScrollView, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router, useFocusEffect, type Href } from "expo-router";
import * as Location from "expo-location";
import { Action, QueryFeedback, guideStyles as s } from "../../components/common/JourneyScreen";
import PressableScale from "../../components/common/PressableScale";
import Text from "../../components/common/ReadableText";
import PlaceCarousel from "../../components/common/PlaceCarousel";
import ExploreEditorial from "../../components/home/ExploreEditorial";
import DailyDiscovery from "../../components/discovery/DailyDiscovery";
import { RegionFilter } from "../../components/discovery/Regions";
import HistoryTimeline from "../../components/discovery/HistoryTimeline";
import { GUIDE as G } from "../../constants/colors";
import { CURATED_MEDIA } from "../../constants/curatedMedia";
import { useApiQuery } from "../../hooks/useApiQuery";
import { getCities, getPlaces } from "../../services/endpoints/places";
import { getFestivals, getHistory } from "../../services/endpoints";
import type { CatalogCity } from "../../services/contracts";
import { useWishlist } from "../../stores/wishlistStore";
import { dailyOrder, nearestCity } from "../../lib/explore";

function Link({title, href}: {title:string; href:Href}) {
  return <PressableScale onPress={()=>router.push(href)} style={{backgroundColor:G.subtle,
    padding:14,borderRadius:16,flexGrow:1,alignItems:"center",justifyContent:"center"}}>
    <Text style={[s.body,{color:G.action}]}>{title}</Text>
  </PressableScale>;
}

function LocalFeed({city, today}: {city:CatalogCity; today:Date}) {
  const params = { city:city.name };
  const places = useApiQuery(signal=>getPlaces({...params,limit:10},signal),[city.id]);
  return <>
    <View style={s.row}>
      <Link title="Place Hub" href={{pathname:"/place-hub",params}}/>
      <Link title="Local knowledge" href={{pathname:"/place-hub",params:{...params,tab:"chat"}}}/>
      <Link title="Ask Bharat" href={{pathname:"/ask-bharat",params}}/>
    </View>
    <QueryFeedback {...places} retry={places.refetch} empty={places.data?.items.length===0?"No sights listed for this city.":undefined}/>
    {!!places.data?.items.length && <PlaceCarousel light title={`Today in ${city.name}`} places={dailyOrder(places.data.items,today)}/>}
    <View style={s.row}>
      <Link title="Find stays" href={{pathname:"/listings",params}}/>
      <Link title="Find restaurants" href={{pathname:"/listings",params:{...params,kind:"restaurants"}}}/>
    </View>
  </>;
}

export default function ExploreScreen() {
  const [today,setToday]=useState(()=>new Date());
  useFocusEffect(useCallback(()=>{setToday(new Date())},[]));
  const [query,setQuery]=useState("");
  const [city,setCity]=useState<CatalogCity>();
  const [busy,setBusy]=useState(false);
  const [note,setNote]=useState("");
  const cities=useApiQuery(signal=>getCities(undefined,signal));
  const matches=cities.data?.filter(c=>c.name.toLowerCase().startsWith(query.trim().toLowerCase())).slice(0,4);
  const cover=dailyOrder(CURATED_MEDIA,today)[0];
  const state=city?.stateName ?? (city?undefined:cover.state);
  const month=today.getMonth()+1;
  const events=useApiQuery(signal=>getFestivals({state,month,limit:4},signal),[state,month]);
  const history=useApiQuery(signal=>getHistory({limit:5,period:"all"},signal));
  const ids=useWishlist().ids.slice(0,12).join(",");
  const saved=useApiQuery(signal=>ids?getPlaces({ids,limit:12},signal):Promise.resolve(null),[ids]);
  function choose(next?:CatalogCity){setCity(next);setQuery("");setNote("")}
  async function locate(){
    setBusy(true);
    setNote("");
    try {
      if(!(await Location.requestForegroundPermissionsAsync()).granted) {
        setNote("Location is off. Type a city above to explore it.");
        return;
      }
      const {coords}=await Location.getCurrentPositionAsync({accuracy:Location.Accuracy.Balanced});
      const next=nearestCity(cities.data??[],{lat:coords.latitude,lng:coords.longitude});
      if(next) choose(next);
      else setNote("No catalog city within 35 km. Search for a city above.");
    } catch {setNote("Couldn’t read your location. Try a city name instead.")}
    finally {setBusy(false)}
  }
  const search=()=>router.push({pathname:"/search",params:{q:query.trim()}});
  const params=state?{state}:{};
  const editorialDay = today.toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
  return <SafeAreaView edges={["top"]} style={s.screen}>
    <ScrollView contentContainerStyle={s.content} keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets>
      <View style={[s.row, { alignItems: "center", justifyContent: "space-between" }]}>
        <Text accessibilityRole="header" style={s.title}>{city?.name??"Explore India"}</Text>
        <Action title="Saved places" onPress={() => router.push("/wishlist")} />
      </View>
      <View style={s.group}>
        <RegionFilter label="Search India" value={query} change={setQuery} submit={search}
          hint="Pick a city for a local feed or search all places, dishes and festivals."/>
        {!!query.trim() && !busy && matches?.map(c=><Action key={c.id} title={`Explore ${c.name} · ${c.stateName??"India"}`} onPress={()=>choose(c)}/>)}
        <View style={s.row}>
          <Action title="Search" variant="primary" onPress={search}/>
          {city && !busy && <Action title="All India" onPress={()=>choose()}/>}
          {!!cities.data?.length && <Action title={busy?"Locating…":"Near me"} disabled={busy} onPress={locate}/>}
        </View>
        {cities.error && <Action title="Retry local discovery" onPress={cities.refetch}/>}
        {!!note && <Text accessibilityLiveRegion="polite" style={s.body}>{note}</Text>}
      </View>
      {city
        ? <LocalFeed key={city.id} city={city} today={today}/>
        : <ExploreEditorial cover={cover}/>}
      <View style={s.row}>
        {!city && <Link title="Ask Bharat" href="/ask-bharat"/>}
        <Link title="States & regions" href="/states"/>
        <Link title="Map" href={city?.stateName ? { pathname: "/map", params: { selected: city.stateName } } : "/map"}/>
      </View>
      <DailyDiscovery key={city?.id ?? "india"} city={city?.name} state={city?.stateName ?? undefined} day={editorialDay} />
      <View style={s.group}>
        <Text style={s.heading}>{state??"India"} · {today.toLocaleString("en-IN",{month:"long"})}</Text>
        {!events.loading && !events.error && events.data?.items.map(f=>
          <Link key={f.id} title={f.name+" →"} href={`/festival/${f.id}`}/>)}
        <View style={s.row}>
          <Link title="Festival calendar" href={{pathname:"/festivals",params}}/>
          <Link title="Food & recipes" href={{pathname:"/food",params}}/>
          <Link title="State stories" href={{pathname:"/story",params}}/>
        </View>
      </View>
      {!!ids && !saved.loading && !saved.error && !!saved.data?.items.length &&
        <PlaceCarousel light key={ids} title="From your saves" places={dailyOrder(saved.data.items,today)}/>}
      <View style={s.row}>
        <Link title="Cultural Passport" href="/passport"/>
        <Link title="Safarnama" href="/feature/safarnama"/>
      </View>
      <Text style={s.heading}>A Journey Through Time</Text>
      {!!history.data?.items.length && <HistoryTimeline entries={history.data.items}/>}
      <View style={s.row}>
        <Link title="All eras" href="/history"/>
        <Link title="Place videos" href="/videos"/>
        <Link title="Threads of India" href="/feature/wardrobe"/>
      </View>
    </ScrollView>
  </SafeAreaView>;
}
