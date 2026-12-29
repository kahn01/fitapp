import React, { useCallback, useEffect, useState } from "react";
import {
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  Pressable,
  ActivityIndicator,
} from "react-native";
import { useFocusEffect } from "expo-router";
import { supabase, useAuth } from "@/auth";
import { estimateFood, type EstimateMetadata } from "@/estimates";
import { C, base } from "@/theme";
type Product = {
  code: string;
  originalName?:string; nutritionComplete?:boolean;
  name: string;
  brand?: string;
  image: string | null;
  source: string;
  per100g: {
    calories: number;
    protein: number;
    carbs: number;
    fat: number;
    fiber: number;
    sugar: number;
  };
  vitamins?: Record<string, { value: number; unit: string }>;
};
type Log = {
  id: string;
  estimate_metadata?:EstimateMetadata|null;
  food_name: string;
  meal_type: string;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  serving_size: number;
  serving_unit: string;
};
const meals = [
  ["breakfast", "Kahvaltı"],
  ["lunch", "Öğle"],
  ["dinner", "Akşam"],
  ["snack", "Atıştırmalık"],
];
const date = () => {
  const d = new Date();
  return [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, "0"),
    String(d.getDate()).padStart(2, "0"),
  ].join("-");
};
const apiBase = (
  process.env.EXPO_PUBLIC_API_BASE_URL ||
  "https://fitapp-kahn01s-projects.vercel.app"
).replace(/\/$/, "");
export default function Food() {
  const { user } = useAuth();
  const [logs, setLogs] = useState<Log[]>([]);
  const [query, setQuery] = useState("");
  const [products, setProducts] = useState<Product[]>([]);
  const [selected, setSelected] = useState<Product | null>(null);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState("");
  const [amount, setAmount] = useState("100");
  const [meal, setMeal] = useState("breakfast");
  const [manual, setManual] = useState(false);
  const [manualName, setManualName] = useState("");
  const [manualKcal, setManualKcal] = useState("");
  const [manualP, setManualP] = useState("");
  const [manualC, setManualC] = useState("");
  const [manualF, setManualF] = useState("");
  const [busy, setBusy] = useState(false);
  const load = useCallback(async () => {
    if (!supabase || !user) return;
    const { data } = await supabase
      .from("food_logs")
      .select(
        "id,food_name,meal_type,calories,protein,carbs,fat,serving_size,serving_unit,estimate_metadata",
      )
      .eq("user_id", user.id)
      .eq("logged_at", date())
      .order("created_at", { ascending: false });
    setLogs((data ?? []) as Log[]);
  }, [user]);
  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );
  useEffect(() => {
    const term = query.trim();
    if (term.length < 2) {
      setProducts([]);
      setSearchError("");
      setSearching(false);
      return;
    }
    setProducts([]);
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setSearching(true);
      setSearchError("");
      try {
        const response = await fetch(
          apiBase +
            "/api/foods/search?" +
            new URLSearchParams({ q: term }).toString(),
          { signal: controller.signal },
        );
        const data = await response.json();
        if (!response.ok)
          throw new Error(data.error || "Besin araması başarısız.");
        if (controller.signal.aborted) return;
        setProducts((data.products ?? []) as Product[]);
        if (!data.products?.length)
          setSearchError("Eşleşme bulunamadı. Manuel kayıt yapabilirsin.");
      } catch (e) {
        if (e instanceof Error && e.name === "AbortError") return;
        setProducts([]);
        setSearchError(
          "Besin veritabanına ulaşılamadı. Manuel kayıt yapabilirsin.",
        );
      } finally {
        if (!controller.signal.aborted) setSearching(false);
      }
    }, 300);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query]);
  const parseNumber = (value: string) => Number(value.trim().replace(",", "."));
  const factor = Math.max(0, parseNumber(amount) || 0) / 100;
  const nutrients = selected
    ? {
        calories: selected.per100g.calories * factor,
        protein: selected.per100g.protein * factor,
        carbs: selected.per100g.carbs * factor,
        fat: selected.per100g.fat * factor,
      }
    : null;
  function choose(product: Product) {
    if(!estimateFood(product,100,meal)){Alert.alert("Eksik veri","Bu adayın kalori ve makrosu doğrulanamadı. Başka aday seç ya da değerleri elle gir.");return;}
    setSelected(product);
    setQuery("");
    setProducts([]);
    setAmount("100");
    setManual(false);
  }
  async function add() {
    if (!supabase || !user || busy) return;
    let foodName = "",
      servingSize = 1,
      servingUnit = "piece",
      kcal = 0,
      p = 0,
      c = 0,
      f = 0,
      vitamins: Record<string, { value: number; unit: string }> = {},
      source = "custom",
      externalId: string | null = null,
      brand: string | null = null,
      imageUrl: string | null = null;
    let estimateMetadata:EstimateMetadata|null=null;
    if (selected) {
      const qty = parseNumber(amount);
      if (!Number.isFinite(qty) || qty <= 0 || qty > 5000) {
        Alert.alert("Miktarı kontrol et", "Miktar 0 ile 5000 arasında olmalı.");
        return;
      }
      const estimate=estimateFood(selected,qty,meal);if(!estimate){Alert.alert("Tahmin yapılamadı","Miktarı ve besin adayını kontrol et.");return;}
      estimateMetadata=estimate.estimate_metadata;
      const scale = qty / 100;
      foodName = selected.name;
      servingSize = qty;
      servingUnit = "g";
      kcal = selected.per100g.calories * scale;
      p = selected.per100g.protein * scale;
      c = selected.per100g.carbs * scale;
      f = selected.per100g.fat * scale;
      vitamins = Object.fromEntries(
        Object.entries(selected.vitamins ?? {}).map(([k, v]) => [
          k,
          { value: v.value * scale, unit: v.unit },
        ]),
      );
      source = selected.source;
      externalId = selected.code;
      brand = selected.brand ?? null;
      imageUrl = selected.image;
    } else if (manual) {
      const vals = [
        parseNumber(manualKcal),
        parseNumber(manualP),
        parseNumber(manualC),
        parseNumber(manualF),
      ];
      if (
        !manualName.trim() ||
        [manualKcal,manualP,manualC,manualF].some(v=>!v.trim()) ||
        vals.some((v) => !Number.isFinite(v) || v < 0)
      ) {
        Alert.alert(
          "Bilgileri kontrol et",
          "Besin adı ve geçerli besin değerleri gerekli.",
        );
        return;
      }
      foodName = manualName.trim();
      kcal = vals[0];
      p = vals[1];
      c = vals[2];
      f = vals[3];
    } else {
      Alert.alert(
        "Besin seç",
        "Arama sonucundan besin seç veya manuel kayıt aç.",
      );
      return;
    }
    setBusy(true);
    const { error } = await supabase
      .from("food_logs")
      .insert({
        user_id: user.id,
        logged_at: date(),
        meal_type: meal,
        food_name: foodName,
        serving_size: servingSize,
        serving_unit: servingUnit,
        calories: kcal,
        protein: p,
        carbs: c,
        fat: f,
        fiber: selected&&selected.per100g.fiber!=null ? selected.per100g.fiber * factor : null,
        sugar: selected&&selected.per100g.sugar!=null ? selected.per100g.sugar * factor : null,
        vitamins,
        source,
        external_id: externalId,
        brand,
        image_url: imageUrl,
        estimate_metadata:estimateMetadata,
      });
    setBusy(false);
    if (error) {
      Alert.alert("Kaydedilemedi", error.message);
      return;
    }
    setSelected(null);
    setQuery("");
    setAmount("100");
    setManualName("");
    setManualKcal("");
    setManualP("");
    setManualC("");
    setManualF("");
    setManual(false);
    await load();
  }
  async function remove(id: string) {
    if (!supabase || !user) return;
    const { error } = await supabase
      .from("food_logs")
      .delete()
      .eq("id", id)
      .eq("user_id", user.id);
    if (error) Alert.alert("Silinemedi", error.message);
    else setLogs((v) => v.filter((x) => x.id !== id));
  }
  const input = (
    placeholder: string,
    value: string,
    change: (v: string) => void,
  ) => (
    <TextInput
      placeholder={placeholder}
      placeholderTextColor={C.subtle}
      keyboardType="decimal-pad"
      value={value}
      onChangeText={change}
      style={[base.field, { flex: 1 }]}
    />
  );
  return (
    <View style={base.screen}>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingTop: 12, paddingBottom: 30 }}
      >
        <Text style={s.kicker}>GÜNLÜK TAKİP</Text>
        <Text style={base.title}>Beslenme.</Text>
        <Text style={base.muted}>
          Türkçe besin aramasıyla öğünlerini kaydet, makrolarını anında hesapla.
        </Text>
        <Text style={base.section}>Besin ara</Text>
        <TextInput
          placeholder="Örn. yumurta, yoğurt, yulaf…"
          placeholderTextColor={C.subtle}
          value={query}
          onChangeText={(v) => {
            setQuery(v);
            setSelected(null);
            setManual(false);
          }}
          style={base.field}
        />
        {searching ? (
          <ActivityIndicator color={C.lime} style={{ marginTop: 14 }} />
        ) : null}
        {products.map((item) => (
          <Pressable
            key={item.source + ":" + item.code}
            onPress={() => choose(item)}
            style={[base.card, s.product]}
          >
            <View style={{ flex: 1 }}>
              <Text style={s.food}>{item.name}</Text>
              <Text style={base.muted}>
                {item.brand || "Besin veritabanı"} · 100 g
              </Text>
              <Text style={s.productMacros}>
                {Math.round(item.per100g.calories)} kcal ·{" "}
                {item.per100g.protein.toFixed(1)} g protein
              </Text>
            </View>
            <Text style={s.choose}>SEÇ +</Text>
          </Pressable>
        ))}
        {searchError ? <Text style={s.notice}>{searchError}</Text> : null}
        {selected ? (
          <View style={[base.card, { gap: 12, marginTop: 12 }]}>
            <Text style={s.food}>{selected.name} · porsiyon tahmini</Text>
            <Text style={base.muted}>
              {selected.brand || "Besin"} · 100 g için besin değerleri
            </Text>
            <TextInput
              value={amount}
              onChangeText={setAmount}
              keyboardType="decimal-pad"
              placeholder="Miktar (gram)"
              placeholderTextColor={C.subtle}
              style={base.field}
            />
            <Text style={s.summary}>
              {Math.round(nutrients?.calories ?? 0)} kcal ·{" "}
              {(nutrients?.protein ?? 0).toFixed(1)}P ·{" "}
              {(nutrients?.carbs ?? 0).toFixed(1)}K ·{" "}
              {(nutrients?.fat ?? 0).toFixed(1)}Y
            </Text>
          </View>
        ) : null}
        <Pressable
          onPress={() => {
            setManual((v) => !v);
            setSelected(null);
            setQuery("");
            setProducts([]);
          }}
          style={s.manualToggle}
        >
          <Text style={s.manualText}>
            {manual ? "− Manuel kaydı kapat" : "+ Manuel besin ekle"}
          </Text>
        </Pressable>
        {manual ? (
          <View style={[base.card, { gap: 10 }]}>
            <TextInput
              placeholder="Besin adı"
              placeholderTextColor={C.subtle}
              value={manualName}
              onChangeText={setManualName}
              style={base.field}
            />
            <View style={s.grid}>
              {input("Kalori", manualKcal, setManualKcal)}
              {input("Protein (g)", manualP, setManualP)}
              {input("Karbonhidrat (g)", manualC, setManualC)}
              {input("Yağ (g)", manualF, setManualF)}
            </View>
          </View>
        ) : null}
        <Text style={base.section}>Öğün</Text>
        <View style={s.meals}>
          {meals.map(([key, label]) => (
            <Text
              key={key}
              onPress={() => setMeal(key)}
              style={[s.meal, meal === key && s.active]}
            >
              {label}
            </Text>
          ))}
        </View>
        <Pressable
          onPress={add}
          disabled={busy}
          style={[base.button, { marginTop: 14 }]}
        >
          <Text style={base.buttonText}>
            {busy ? "Kaydediliyor…" : "Öğünü kaydet"}
          </Text>
        </Pressable>
        <Text style={base.section}>Bugünkü kayıtlar · {logs.length}</Text>
        {logs.length === 0 ? (
          <View style={base.card}>
            <Text style={base.muted}>
              Henüz kayıt yok. İlk öğününü yukarıdan ekleyebilirsin.
            </Text>
          </View>
        ) : (
          logs.map((x) => (
            <View key={x.id} style={[base.card, s.log]}>
              <View style={{ flex: 1 }}>
                <Text style={s.food}>{x.food_name}{x.estimate_metadata?" · tahmin":""}</Text>
                <Text style={base.muted}>
                  {meals.find((m) => m[0] === x.meal_type)?.[1] ?? x.meal_type}{" "}
                  · {x.serving_size}{" "}
                  {x.serving_unit === "piece" ? "adet" : x.serving_unit}
                </Text>
                <Text style={s.productMacros}>
                  {Math.round(x.protein)}P / {Math.round(x.carbs)}K /{" "}
                  {Math.round(x.fat)}Y
                </Text>
              </View>
              <View style={{ alignItems: "flex-end", gap: 8 }}>
                <Text style={s.kcal}>{Math.round(x.calories)} kcal</Text>
                <Text
                  onPress={() =>
                    Alert.alert("Kaydı sil", "Bu öğün silinsin mi?", [
                      { text: "Vazgeç", style: "cancel" },
                      {
                        text: "Sil",
                        style: "destructive",
                        onPress: () => remove(x.id),
                      },
                    ])
                  }
                  style={{ color: C.danger, fontSize: 11 }}
                >
                  Sil
                </Text>
              </View>
            </View>
          ))
        )}
      </ScrollView>
    </View>
  );
}
const s = StyleSheet.create({
  kicker: { color: C.lime, fontSize: 9, fontWeight: "900", letterSpacing: 2 },
  meals: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  meal: {
    overflow: "hidden",
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 20,
    color: C.muted,
    paddingHorizontal: 10,
    paddingVertical: 8,
    fontSize: 10,
    fontWeight: "800",
  },
  active: { backgroundColor: C.lime, color: C.bg, borderColor: C.lime },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  log: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 8,
    padding: 14,
  },
  food: { color: C.text, fontSize: 14, fontWeight: "800", marginBottom: 4 },
  kcal: { color: C.lime, fontSize: 12, fontWeight: "900" },
  product: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 8,
    padding: 14,
  },
  productMacros: {
    color: C.lime,
    fontSize: 11,
    fontWeight: "800",
    marginTop: 7,
  },
  choose: { color: C.lime, fontSize: 10, fontWeight: "900", letterSpacing: 1 },
  notice: { color: C.muted, fontSize: 12, marginTop: 9 },
  manualToggle: { paddingVertical: 14 },
  manualText: { color: C.lime, fontSize: 12, fontWeight: "800" },
  summary: { color: C.lime, fontSize: 13, fontWeight: "900" },
});
