import { router } from "expo-router";
import { Action } from "../common/JourneyScreen";
import { continueAfterAuth } from "../../lib/clerk";
import { useAppAuth } from "../../providers/authContext";
import AuthChrome from "./AuthChrome";

export default function AccountUnavailable({next}:{next?:string}) {
  const {retry} = useAppAuth();
  return <AuthChrome title="Sign-in unavailable" subtitle="You can still explore places and plan a trip as a guest. Sign in later to open saved trips.">
    {retry && <Action title="Try again" onPress={retry} />}
    <Action title="Continue as Guest" variant="primary" onPress={()=>continueAfterAuth(next)} />
    <Action title="Cancel sign in" onPress={()=>router.canGoBack()?router.back():router.replace(next==="/welcome?finish=1"?"/welcome":"/profile")} />
  </AuthChrome>
}
