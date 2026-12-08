import React,{useEffect} from "react";
import {Stack,useRouter,useSegments} from "expo-router";
import {ActivityIndicator,View} from "react-native";
import {AuthProvider,useAuth} from "@/auth";
import {C} from "@/theme";
function Guard(){const {user,loading}=useAuth();const segments=useSegments();const router=useRouter();useEffect(()=>{if(loading)return;const login=segments[0]==="login";if(!user&&!login)router.replace("/login");else if(user&&login)router.replace("/(tabs)");},[user,loading,segments,router]);if(loading)return <View style={{flex:1,backgroundColor:C.bg,alignItems:"center",justifyContent:"center"}}><ActivityIndicator color={C.lime} size="large"/></View>;return <Stack screenOptions={{headerShown:false,contentStyle:{backgroundColor:C.bg},animation:"fade"}}><Stack.Screen name="login"/><Stack.Screen name="(tabs)"/><Stack.Screen name="recovery"/><Stack.Screen name="coach"/><Stack.Screen name="reports"/></Stack>;}
export default function Root(){return <AuthProvider><Guard/></AuthProvider>;}