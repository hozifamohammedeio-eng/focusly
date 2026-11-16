"use client";
import { useRef, useState } from "react";
import { useExperience } from "../study-continuity/experience-provider";
import { saveCityPreference } from "../study-continuity/preference-actions";
import { announceStudyChange } from "../planning/live-context";
export function useCityPreferences() {
 const experience=useExperience(),busy=useRef(false);
 const [status,setStatus]=useState<"ready"|"saving"|"saved"|"failed">("ready");
 async function change(key:"city_preview"|"city_preview_motion"|"city_life",value:boolean){
  if(busy.current)return;
  const revision=experience.previewField(key,value);
  if(!experience.available || !navigator.onLine){setStatus("failed");return;}
  busy.current=true;setStatus("saving");
  try{if(await saveCityPreference(key,value)){setStatus(experience.acknowledgeField(key,revision)?"saved":"failed");announceStudyChange();}else setStatus("failed");}catch{setStatus("failed");}finally{busy.current=false;}
 }
 return {value:experience.value,status,change};
}
