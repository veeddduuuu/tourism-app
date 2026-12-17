# Aaroh · Android screen index

[Open the interactive phone map](phone-map.html) for the walkthrough, screen links, component notes and Android acceptance plan.

Design review · 17 December 2026 · UI means a screen exists in source. Limited indicates a dependency or platform gap. Preview means a bounded experience. Proposed indicates new interface work. All placements are recommendations.

Weight 5 gets persistent or first-screen access, 4 a prominent row, 3 a contextual action, 2 a detail or setting and 1 a reserved slot. Hide unavailable actions in production.

First launch → Welcome → three skippable slides → optional tour → Home. Highlight Search India, Trips → Plan a trip, Tools → Translate and You → Cultural Passport. Count each successful screen opening once. Resume from Home → Get started, replay from You → Feature guide.

## Launch

| Screen | Weight | Scope | Entry or route | Components in order | Guided action |
|---|---|---|---|---|---|
| Welcome | 5 | UI | `index → welcome` | Aarohi • BackdropVideo with still fallback • Get started • Guest • Sign in • Suvidha | Choose Get started |
| Feature walkthrough | 5 | Proposed | `welcome` | IntroPager • position dots • Next • Back • Skip | Advance a slide |
| Guided tour | 4 | Proposed | `shared overlay` | TourAnchor • spotlight • TourPrompt • Skip step • End tour | Open the highlighted screen |

## Home

| Screen | Weight | Scope | Entry or route | Components in order | Guided action |
|---|---|---|---|---|---|
| Home | 5 | UI | `(tabs)/index` | AppHeader • GlassSearch • PlannerBanner or next stop • Ask Bharat • GetStartedCard • FeaturedDestinations • FestivalSection • PopularFoods • HistorySection | Open search |
| Get started | 5 | Proposed | `Home → checklist` | ProgressBar • four task rows • Resume • Hide | Open an unfinished task |
| Search India | 5 | UI | `search` | Query • grouped places, dishes and festivals • no matches • retry | Enter a place and open a result |
| Ask Bharat | 4 | Preview | `ask-bharat` | Reviewed English Teej and Kalbelia prompts • answer • citations • conflicting dates or unknown | Open a source |

## Explore

| Screen | Weight | Scope | Entry or route | Components in order | Guided action |
|---|---|---|---|---|---|
| Explore | 5 | UI | `(tabs)/explore` | Search • map/list • region cards • culture categories • feature guide | Choose a region |
| States & territories | 5 | UI | `states → state` | StateCard • region filter • paged sights • plan this state | Select a state |
| India map | 4 | UI | `map` | IndiaMap • StateShape • search • selected state sheet • list alternative | Select a state on the map |
| Place details | 5 | UI | `States → destination/[id]` | PlaceCarousel • facts • SavePlaceButton • Plan • directions • stamp • open guide | Save a place |
| Local guide | 4 | UI | `Place → place-hub` | Story • food • nearby sights • history and festivals • Sthanik Gyaan | Open nearby sights |
| Sthanik Gyaan | 4 | Limited | `Place → place-hub` | Place name • food and customs prompts • AI answer • retry • no resident claims | Select a local question |
| Read or listen | 3 | Limited | `Place → story` | StoryCard • narration • sources • play/stop • TranslateAction • text fallback | Start narration or read the source |
| On-site compass | 3 | Limited | `Place → place-view` | Distance • bearing • foreground location • external directions | Open directions |
| Identify a monument | 3 | Proposed | `Place → photo lookup` | Consent • camera or gallery • review photo • uncertain matches • confirm place • manual search. Recognition endpoint needs a model. Live AR stays gated | Choose manual lookup |
| Regional food | 4 | UI | `(tabs)/food` | Search • state and diet filters • dish cards • nearby restaurants shortcut | Apply a diet filter |
| Dish & recipe | 3 | Limited | `Food → food/[id]` | Dish origin • ingredients • portions where supported • cooking steps • missing recipe state | Expand ingredients |
| Festival calendar | 4 | UI | `(tabs)/festivals` | Month picker • state • festival cards • reminders | Change month |
| Festival guide | 3 | Limited | `Calendar → festival/[id]` | Traditions • seasonal versus verified dates • add reminder • plan around event only for confirmed dates | Read date details |
| A Journey Through Time | 4 | UI | `(tabs)/history` | Period filters • event timeline • comparison entry | Choose an era |
| Historical event | 3 | UI | `Timeline → history/[id]` | Date • narrative • sources where available • related places | Open a related place |
| Then & now | 3 | Preview | `History → monument-time` | Taj photographs • dated captions • comparison slider and buttons • attribution | Move comparison slider |
| Threads of India | 3 | Preview | `Culture → feature/wardrobe` | Illustrated garment picker • colour • pattern • size concept | Change a pattern |
| Traditional attire preview | 3 | Preview | `Wardrobe → feature/try-on` | City • fictional illustration if supported • static fallback • reserve 3D and live fitting for later | Choose a garment |
| India in motion | 3 | Preview | `Culture → cinema` | Licensed photo motion • pause • next • credits | Pause the gallery |
| Landmark films | 1 | Limited | `Cinema → videos` | Video list • player • captions • unavailable state. No generated film promise | Open an available title |
| Karigar Connect | 3 | Proposed | `Culture → feature/karigar` | Region • craft • reviewed workshop • session • contact artisan. No checkout | Filter workshops |
| Dharohar Sevak | 3 | Proposed | `Place → feature/dharohar` | Approved project • partner • dated conservation updates • no donations | Read a project update |

## Trips

| Screen | Weight | Scope | Entry or route | Components in order | Guided action |
|---|---|---|---|---|---|
| My Trips | 5 | UI | `(tabs)/my-trips · trips · (tabs)/ai-plan` | New trip • active map • resume draft • saved and past trips • account state | Open trip preferences |
| Plan a trip | 5 | UI | `state-selector → trip-preferences` | PlanningDesk • Route and TripCalendar • Budget and party • group/per-person INR • BudgetSplit targets • Style photo presets and custom preferences • Review • generate | Pick travel dates |
| Plan with Aarohi | 4 | Limited | `Trips → plan-with-aarohi` | Free text • follow-up • per-person or total budget • editable preference handoff | Review parsed details |
| Tirtha Yatra | 3 | Proposed | `Preferences → feature/tirtha` | Pilgrimage switch • Amritsar pilot • mobility • rest • source guidance • unsupported circuit state | Read supported route |
| Day-by-day itinerary | 5 | Limited | `Plan → itinerary` | Progress • stop waiting • retry • Start trip • Trip tools • save • DayTimeline • place links • festival overlap • DayRouteEditor • visiting conflicts • category, group and individual estimates | Switch days |
| Edit with chat | 3 | Limited | `Itinerary → trip-chat` | Change request • revision • cost and day comparison • over-cap revision prompt • confirm • history | Review a change |
| Route order | 3 | Limited | `Itinerary → route-order` | City search • stop list • move up/down • optimize distance • undo • web-only saving | Move a stop |
| Rain alternatives | 3 | Limited | `Itinerary → rain-plan` | Forecast time • affected stops • alternatives • review before applying | Inspect an alternative |
| Potli AI | 4 | Limited | `Saved trip → packing-list/[tripId]` | Sign-in and saved trip required • weather and customs • grouped checklist • progress | Tick a packed item |
| Expense tracker | 4 | Limited | `Itinerary → budget` | Plan estimate versus actual expenses • amount • category • ledger • edit and delete • web-only saving | Open add expense |
| Trip companion | 5 | Limited | `Itinerary → trip-companion` | TripMap • day stops list • next stop • visited • nearby services • directions • memory • end tracking | Select the next stop |

## Tools

| Screen | Weight | Scope | Entry or route | Components in order | Guided action |
|---|---|---|---|---|---|
| Travel tools | 5 | Proposed | `(tabs)/tools` | Translate • Nearby • Weather • language shortcuts • downloads • trip utilities | Open Translate |
| Translate | 5 | Limited | `(tabs)/translate` | LanguageBar • LanguagePickerModal • swap • text • VoiceInputPanel • ResultPanel • copy • listen • save • supported pairs only | Swap languages |
| Pocket phrasebook | 4 | UI | `Translate → (tabs)/translate` | QuickPhrasesSection • bundled phrases • SavedPhrasesSection for accounts | Choose a quick phrase |
| Nearby stays & food | 5 | Limited | `listings` | City or trip context • hotels / restaurants • results • attribution • directions • unknown prices omitted • no booking | Switch to restaurants |
| Nearby essentials | 4 | Limited | `Nearby → trip-companion` | Location or stop • service types • map pins • list • distance • directions | Choose a service type |
| Weather | 4 | Limited | `weather` | City • seven-day forecast • cloud and rain • refresh time • rain alternatives | Choose a city |
| Offline regions | 3 | Limited | `offline` | Text pack list • download • search • remove • browser snapshots only until native storage verified | Inspect pack contents |
| Suraksha Shield | 4 | Proposed | `Nearby → feature/suraksha` | Reviewed local reports • coverage time • consented account report • pending moderation • no dispatch or guaranteed alerts | Read coverage limits |
| Listing reliability | 2 | Proposed | `Nearby → source sheet` | Source • freshness • evidence gaps • report issue • suppress unsupported rankings | Inspect a source |

## You

| Screen | Weight | Scope | Entry or route | Components in order | Guided action |
|---|---|---|---|---|---|
| You | 5 | UI | `(tabs)/profile` | Account • library • reminders • preferences • help • privacy | Open Cultural Passport |
| Wishlist | 4 | UI | `wishlist` | Device saves • place cards • remove • empty Explore link | Reopen a saved place |
| Cultural Passport | 4 | Limited | `passport` | ManualPassport • state counts • PassportAlbum • verified visits and badges separate • memories | Open stamp album |
| Record a visit | 3 | Limited | `Place → passport` | Manual device stamp • CheckInButton for account GPS verification • eligibility and denial feedback | Inspect stamp options |
| Safarnama | 4 | Limited | `Passport → feature/safarnama` | Dated notes • trip/stop • up to three photos • search • edit • confirm delete • local narrative • share • web print/PDF | Open a new note |
| Festival reminders | 3 | Limited | `reminders` | Account list • festival link • remove • saved state distinct from push delivery | Open reminder details |
| Choose a guide | 2 | UI | `guide-selector` | GuideAvatar • guide choices • preview • select • GuideCompanion | Preview a guide |
| Suvidha | 4 | Limited | `feature/suvidha` | Larger text • reduced motion • relaxed pace • supported screens only | Toggle larger text |
| App language | 2 | Proposed | `feature/localization` | Reviewed locales • preview • apply • English fallback • separate from translation | Preview available language |
| Account access | 3 | Limited | `(auth)/login · (auth)/register · sso-callback` | Guest • registration • sign-in • verification • SSO return • sign out • reserve deletion and privacy controls | View sign-in options |
| Diagnostics & privacy | 2 | UI | `diagnostics` | Analytics choice • service status • retry • privacy help | Review analytics preference |
| Photo credits | 2 | UI | `credits` | Asset list • creator • licence • source | Open attribution |
| Feature guide | 3 | Proposed | `showcase → feature/[id]` | Search all enabled features • jump to screen • replay help • previews clearly separated | Choose a feature |
| Membership & rewards | 1 | Proposed | `feature/membership` | Benefits • terms • entitlements • restore • no purchase until billing ready | Review terms |
| Content corrections | 1 | Proposed | `Detail → report issue` | Source • correction form • consent • moderation status • editorial CMS stays internal | Open correction form |
