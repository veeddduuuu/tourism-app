import React,{useState} from "react"
import {Image,Text,View} from "react-native"
import {desk,DeskButton,PlanningDesk,usePlannerDraft} from "../components/trip/PlanningDesk"
import {TextInput} from "../components/common/EditorialControls"
import {apiPost} from "../services/http"
import type {TripPrefs} from "../stores/appStore"
type Draft=Partial<TripPrefs>&{perPerson?:boolean}
export default function PlanWithAarohi(){
 const [draft,setDraft]=useState<Draft>({})
 const [question,setQuestion]=useState<string|null>("Tell me where you’d like to go and what you have in mind.")
 const [message,setMessage]=useState("")
 const [error,setError]=useState("")
 const [busy,setBusy]=useState(false)
 const open=usePlannerDraft()
 const {perPerson,...details}=draft
 if(perPerson&&details.budget)details.budget*=details.travelers??1
 async function send(){
 if(!message.trim()||busy)return
 setBusy(true);setError("")
 try{
 const result=await apiPost<{draft:Draft;question:string|null}>("/ai/trip/brief",{message:message.trim(),current:draft},{timeoutMs:35000})
 setDraft(result.draft);setQuestion(result.question);setMessage("")
 }catch{setError("I couldn’t read that just now. Try again or enter the details yourself.")}
 finally{setBusy(false)}
 }
 const lines=[details.origin&&'From '+details.origin,details.startDate&&[details.startDate,details.endDate].filter(Boolean).join(' — '),details.travelers&&details.travelers+' travelling',draft.budget&&'₹'+draft.budget.toLocaleString("en-IN")+(perPerson?' per person':' total'),details.interests?.join(', '),details.constraints?.mustVisit].filter(Boolean)
 return <PlanningDesk title="Plan with Aarohi" summary={<><Text style={[desk.title,{color:'#fffdf7'}]}>{draft.destination||'Your trip'}</Text>{lines.map((line,i)=><Text key={i} style={desk.light}>{line}</Text>)}</>}>
 <View style={desk.row}><Image source={require('../assets/guides/aarohi.jpg')} style={{width:56,height:56,borderRadius:28}}/><Text accessibilityLiveRegion="polite" style={[desk.text,{flex:1}]}>{question??"Your trip is ready to review. You can still change any detail."}</Text></View>
 <TextInput multiline maxLength={1200} editable={!busy} style={[desk.input,{minHeight:124,textAlignVertical:"top"}]} accessibilityLabel="Message Aarohi" placeholder={question===null?"Change a detail…":lines.length?"Your reply…":"Four of us are heading from Delhi to Sikkim for a week in December. We have ₹35,000 and love hiking."} value={message} onChangeText={setMessage}/>
 {!!error&&<Text accessibilityRole="alert" style={desk.text}>{error}</Text>}
 <View style={desk.row}>{question===null&&!message.trim()?<DeskButton title="Review trip" onPress={()=>open(details,true)}/>:<DeskButton title={busy?"Reading…":"Send"} disabled={busy||!message.trim()} onPress={()=>void send()}/>}
 <DeskButton title="Enter details myself" quiet disabled={busy} onPress={()=>open(details)}/></View>
 </PlanningDesk>
}
