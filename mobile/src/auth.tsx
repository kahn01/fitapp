import React,{createContext,useContext,useEffect,useMemo,useState} from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import "react-native-url-polyfill/auto";
import {createClient,processLock,type Session,type User} from "@supabase/supabase-js";
const url=process.env.EXPO_PUBLIC_SUPABASE_URL,key=process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;
export const supabase=url&&key?createClient(url,key,{auth:{storage:AsyncStorage,autoRefreshToken:true,persistSession:true,detectSessionInUrl:false,lock:processLock}}):null;
type Auth={session:Session|null;user:User|null;loading:boolean;signIn:(e:string,p:string)=>Promise<string|null>;signUp:(e:string,p:string,n:string)=>Promise<{error:string|null;confirm:boolean}>;signOut:()=>Promise<void>};
const Context=createContext<Auth|null>(null);
export function AuthProvider({children}:React.PropsWithChildren){const [session,setSession]=useState<Session|null>(null);const [loading,setLoading]=useState(true);
useEffect(()=>{if(!supabase){setLoading(false);return;}let alive=true;supabase.auth.getSession().then(({data,error})=>{if(alive){setSession(error?null:data.session);setLoading(false);}});const {data}=supabase.auth.onAuthStateChange((_e,s)=>{if(alive){setSession(s);setLoading(false);}});return()=>{alive=false;data.subscription.unsubscribe();};},[]);
const value=useMemo<Auth>(()=>({session,user:session?.user??null,loading,
signIn:async(e,p)=>{if(!supabase)return "Supabase yapılandırılmamış.";const {error}=await supabase.auth.signInWithPassword({email:e.trim(),password:p});return error?.message??null;},
signUp:async(e,p,n)=>{if(!supabase)return {error:"Supabase yapılandırılmamış.",confirm:false};const {data,error}=await supabase.auth.signUp({email:e.trim(),password:p,options:{data:{full_name:n.trim()}}});return {error:error?.message??null,confirm:!error&&!data.session};},
signOut:async()=>{if(supabase)await supabase.auth.signOut();}}),[session,loading]);
return <Context.Provider value={value}>{children}</Context.Provider>;}
export function useAuth(){const v=useContext(Context);if(!v)throw new Error("AuthProvider missing");return v;}