import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from "react-native";
import { useNavigation } from "@react-navigation/native";
import { useRoute } from "@react-navigation/native";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";

import { RootStackParamList } from "../navigation/types";
import { colors } from "../theme/colors";
import SectionCard from "../components/SectionCard";
import FormRow from "../components/FormRow";
import ToggleField from "../components/ToggleField";
import ActionButton from "../components/ActionButton";
import RiskBadge from "../components/RiskBadge";
import ScreenShell from "../components/ScreenShell";
import {
  RiskAssessment,
  ScreeningInput,
  ScreeningRecord,
  Sex,
} from "../data/types";
import { assessTbRisk } from "../data/risk";
import { getScreeningById, insertScreening, updateScreening } from "../data/db";
import { requestAutoSync } from "../data/sync";

const sexOptions: { label: string; value: Sex }[] = [
  { label: "Female", value: "female" },
  { label: "Male", value: "male" },
  { label: "Other", value: "other" },
];

export default function NewScreeningScreen() {
  const navigation =
    useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const route = useRoute();
  const recordId =
    "params" in route &&
    route.params &&
    typeof (route.params as { recordId?: unknown }).recordId === "number"
      ? (route.params as { recordId: number }).recordId
      : null;
  const isEditing = recordId !== null;
  const { width } = useWindowDimensions();
  const isWide = width >= 820;

  const [patientCode, setPatientCode] = useState("");
  const [age, setAge] = useState("");
  const [sex, setSex] = useState<Sex>("female");
  const [coughWeeks, setCoughWeeks] = useState("");
  const [fever, setFever] = useState(false);
  const [nightSweats, setNightSweats] = useState(false);
  const [weightLoss, setWeightLoss] = useState(false);
  const [chestPain, setChestPain] = useState(false);
  const [fatigue, setFatigue] = useState(false);
  const [hemoptysis, setHemoptysis] = useState(false);
  const [sputumProduction, setSputumProduction] = useState(false);
  const [appetiteLoss, setAppetiteLoss] = useState(false);
  const [shortnessOfBreath, setShortnessOfBreath] = useState(false);
  const [swollenLymphNodes, setSwollenLymphNodes] = useState(false);
  const [tbContact, setTbContact] = useState(false);
  const [householdTbContact, setHouseholdTbContact] = useState(false);
  const [hivPositive, setHivPositive] = useState(false);
  const [diabetes, setDiabetes] = useState(false);
  const [smokingHistory, setSmokingHistory] = useState(false);
  const [malnutrition, setMalnutrition] = useState(false);
  const [pregnancy, setPregnancy] = useState(false);
  const [crowdedExposure, setCrowdedExposure] = useState(false);
  const [healthcareWorkerExposure, setHealthcareWorkerExposure] =
    useState(false);
  const [priorTb, setPriorTb] = useState(false);
  const [failedPriorTreatment, setFailedPriorTreatment] = useState(false);
  const [geneXpertAvailable, setGeneXpertAvailable] = useState(false);
  const [sputumSmearAvailable, setSputumSmearAvailable] = useState(false);
  const [chestXrayAvailable, setChestXrayAvailable] = useState(false);
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);
  const [loadingRecord, setLoadingRecord] = useState(isEditing);

  const applyRecord = useCallback((record: ScreeningRecord) => {
    setPatientCode(record.patientCode);
    setAge(String(record.age || ""));
    setSex(record.sex);
    setCoughWeeks(String(record.coughWeeks || ""));
    setFever(record.fever);
    setNightSweats(record.nightSweats);
    setWeightLoss(record.weightLoss);
    setChestPain(record.chestPain);
    setFatigue(record.fatigue);
    setHemoptysis(record.hemoptysis);
    setSputumProduction(record.sputumProduction);
    setAppetiteLoss(record.appetiteLoss);
    setShortnessOfBreath(record.shortnessOfBreath);
    setSwollenLymphNodes(record.swollenLymphNodes);
    setTbContact(record.tbContact);
    setHouseholdTbContact(record.householdTbContact);
    setHivPositive(record.hivPositive);
    setDiabetes(record.diabetes);
    setSmokingHistory(record.smokingHistory);
    setMalnutrition(record.malnutrition);
    setPregnancy(record.pregnancy);
    setCrowdedExposure(record.crowdedExposure);
    setHealthcareWorkerExposure(record.healthcareWorkerExposure);
    setPriorTb(record.priorTb);
    setFailedPriorTreatment(record.failedPriorTreatment);
    setGeneXpertAvailable(record.geneXpertAvailable);
    setSputumSmearAvailable(record.sputumSmearAvailable);
    setChestXrayAvailable(record.chestXrayAvailable);
    setNotes(record.notes);
  }, []);

  useEffect(() => {
    if (!recordId) {
      setLoadingRecord(false);
      return;
    }

    let active = true;
    setLoadingRecord(true);
    getScreeningById(recordId)
      .then((record) => {
        if (!active) {
          return;
        }
        if (!record) {
          Alert.alert(
            "Record not found",
            "This screening could not be loaded.",
          );
          navigation.goBack();
          return;
        }
        applyRecord(record);
      })
      .finally(() => {
        if (active) {
          setLoadingRecord(false);
        }
      });

    return () => {
      active = false;
    };
  }, [applyRecord, navigation, recordId]);

  const draftInput = useMemo<ScreeningInput>(() => {
    const ageValue = Number.parseInt(age, 10);
    const coughWeeksValue = Number.parseInt(coughWeeks, 10);

    return {
      patientCode: patientCode.trim(),
      age: Number.isFinite(ageValue) && ageValue > 0 ? ageValue : 0,
      sex,
      coughWeeks:
        Number.isFinite(coughWeeksValue) && coughWeeksValue > 0
          ? coughWeeksValue
          : 0,
      fever,
      nightSweats,
      weightLoss,
      chestPain,
      fatigue,
      hemoptysis,
      sputumProduction,
      appetiteLoss,
      shortnessOfBreath,
      swollenLymphNodes,
      tbContact,
      householdTbContact,
      hivPositive,
      diabetes,
      smokingHistory,
      malnutrition,
      pregnancy,
      crowdedExposure,
      healthcareWorkerExposure,
      priorTb,
      failedPriorTreatment,
      geneXpertAvailable,
      sputumSmearAvailable,
      chestXrayAvailable,
      notes: notes.trim(),
    };
  }, [
    age,
    chestPain,
    coughWeeks,
    appetiteLoss,
    chestXrayAvailable,
    crowdedExposure,
    diabetes,
    failedPriorTreatment,
    fatigue,
    fever,
    geneXpertAvailable,
    healthcareWorkerExposure,
    hemoptysis,
    hivPositive,
    householdTbContact,
    malnutrition,
    nightSweats,
    notes,
    patientCode,
    pregnancy,
    priorTb,
    sex,
    shortnessOfBreath,
    smokingHistory,
    sputumProduction,
    sputumSmearAvailable,
    swollenLymphNodes,
    tbContact,
    weightLoss,
  ]);

  const draftAssessment = useMemo<RiskAssessment>(
    () => assessTbRisk(draftInput),
    [draftInput],
  );
  const hasClinicalInput =
    draftInput.coughWeeks > 0 ||
    fever ||
    nightSweats ||
    weightLoss ||
    chestPain ||
    fatigue ||
    hemoptysis ||
    sputumProduction ||
    appetiteLoss ||
    shortnessOfBreath ||
    swollenLymphNodes ||
    tbContact ||
    householdTbContact ||
    hivPositive ||
    diabetes ||
    smokingHistory ||
    malnutrition ||
    pregnancy ||
    crowdedExposure ||
    healthcareWorkerExposure ||
    priorTb ||
    failedPriorTreatment;

  const resetForm = () => {
    setPatientCode("");
    setAge("");
    setSex("female");
    setCoughWeeks("");
    setFever(false);
    setNightSweats(false);
    setWeightLoss(false);
    setChestPain(false);
    setFatigue(false);
    setHemoptysis(false);
    setSputumProduction(false);
    setAppetiteLoss(false);
    setShortnessOfBreath(false);
    setSwollenLymphNodes(false);
    setTbContact(false);
    setHouseholdTbContact(false);
    setHivPositive(false);
    setDiabetes(false);
    setSmokingHistory(false);
    setMalnutrition(false);
    setPregnancy(false);
    setCrowdedExposure(false);
    setHealthcareWorkerExposure(false);
    setPriorTb(false);
    setFailedPriorTreatment(false);
    setGeneXpertAvailable(false);
    setSputumSmearAvailable(false);
    setChestXrayAvailable(false);
    setNotes("");
  };

  const handleSubmit = async () => {
    const ageValue = Number.parseInt(age, 10);

    if (!Number.isFinite(ageValue) || ageValue <= 0) {
      Alert.alert("Missing age", "Please enter a valid age to continue.");
      return;
    }

    try {
      setSaving(true);
      const assessment = assessTbRisk(draftInput);
      if (recordId) {
        await updateScreening(recordId, draftInput, assessment);
        requestAutoSync();
        navigation.navigate("ScreeningResult", { recordId });
      } else {
        const newRecordId = await insertScreening(draftInput, assessment);
        if (!newRecordId) {
          throw new Error("Failed to save the screening record.");
        }
        requestAutoSync();
        navigation.navigate("ScreeningResult", { recordId: newRecordId });
        resetForm();
      }
    } catch (error) {
      console.warn("Unable to save screening record", error);
      Alert.alert("Save failed", "Unable to save this screening record.");
    } finally {
      setSaving(false);
    }
  };

  if (loadingRecord) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator color={colors.primary} size="large" />
        <Text style={styles.loadingText}>Loading screening...</Text>
      </View>
    );
  }

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <ScreenShell
        title={isEditing ? "Edit Screening" : "New Screening"}
        subtitle={
          isEditing
            ? "Update the record and recalculate the triage response."
            : "Capture symptoms, risk factors, and a local decision-support result in one offline workflow."
        }
      >
        <ScrollView
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.content}
        >
          <View
            style={[styles.responsiveRow, isWide && styles.responsiveRowWide]}
          >
            <View style={styles.mainColumn}>
              <SectionCard title="Patient Details" eyebrow="Step 1">
                <FormRow
                  label="Patient code"
                  helper="Optional clinic identifier."
                >
                  <TextInput
                    value={patientCode}
                    onChangeText={setPatientCode}
                    placeholder="PHC-0001"
                    placeholderTextColor={colors.faint}
                    autoCapitalize="characters"
                    style={styles.input}
                  />
                </FormRow>
                <View
                  style={[styles.twoColumn, isWide && styles.twoColumnWide]}
                >
                  <View style={styles.fieldColumn}>
                    <FormRow label="Age">
                      <TextInput
                        value={age}
                        onChangeText={setAge}
                        placeholder="Years"
                        placeholderTextColor={colors.faint}
                        keyboardType="numeric"
                        style={styles.input}
                      />
                    </FormRow>
                  </View>
                  <View style={styles.fieldColumn}>
                    <FormRow label="Sex">
                      <View style={styles.segmented}>
                        {sexOptions.map((option) => (
                          <Pressable
                            accessibilityRole="button"
                            key={option.value}
                            onPress={() => setSex(option.value)}
                            style={({ pressed }) => [
                              styles.segment,
                              sex === option.value && styles.segmentActive,
                              pressed && styles.segmentPressed,
                            ]}
                          >
                            <Text
                              style={
                                sex === option.value
                                  ? styles.segmentTextActive
                                  : styles.segmentText
                              }
                            >
                              {option.label}
                            </Text>
                          </Pressable>
                        ))}
                      </View>
                    </FormRow>
                  </View>
                </View>
              </SectionCard>

              <SectionCard title="Symptoms" eyebrow="Step 2">
                <FormRow label="Cough duration">
                  <TextInput
                    value={coughWeeks}
                    onChangeText={setCoughWeeks}
                    placeholder="Weeks"
                    placeholderTextColor={colors.faint}
                    keyboardType="numeric"
                    style={styles.input}
                  />
                </FormRow>
                <ToggleField label="Fever" value={fever} onChange={setFever} />
                <ToggleField
                  label="Night sweats"
                  value={nightSweats}
                  onChange={setNightSweats}
                />
                <ToggleField
                  label="Unexplained weight loss"
                  value={weightLoss}
                  onChange={setWeightLoss}
                />
                <ToggleField
                  label="Chest pain"
                  value={chestPain}
                  onChange={setChestPain}
                />
                <ToggleField
                  label="Fatigue"
                  value={fatigue}
                  onChange={setFatigue}
                />
                <ToggleField
                  label="Hemoptysis (coughing blood)"
                  value={hemoptysis}
                  onChange={setHemoptysis}
                />
                <ToggleField
                  label="Sputum production"
                  value={sputumProduction}
                  onChange={setSputumProduction}
                />
                <ToggleField
                  label="Loss of appetite"
                  value={appetiteLoss}
                  onChange={setAppetiteLoss}
                />
                <ToggleField
                  label="Shortness of breath"
                  value={shortnessOfBreath}
                  onChange={setShortnessOfBreath}
                />
                <ToggleField
                  label="Swollen lymph nodes"
                  value={swollenLymphNodes}
                  onChange={setSwollenLymphNodes}
                />
              </SectionCard>
            </View>

            <View style={styles.sideColumn}>
              <SectionCard title="Risk Factors" eyebrow="Step 3">
                <ToggleField
                  label="Contact with known TB case"
                  value={tbContact}
                  onChange={setTbContact}
                />
                <ToggleField
                  label="Household TB contact"
                  value={householdTbContact}
                  onChange={setHouseholdTbContact}
                />
                <ToggleField
                  label="HIV positive"
                  value={hivPositive}
                  onChange={setHivPositive}
                />
                <ToggleField
                  label="Diabetes"
                  value={diabetes}
                  onChange={setDiabetes}
                />
                <ToggleField
                  label="Smoking history"
                  value={smokingHistory}
                  onChange={setSmokingHistory}
                />
                <ToggleField
                  label="Malnutrition or low BMI"
                  value={malnutrition}
                  onChange={setMalnutrition}
                />
                <ToggleField
                  label="Pregnancy"
                  value={pregnancy}
                  onChange={setPregnancy}
                />
                <ToggleField
                  label="Prison, mining, shelter, or crowded exposure"
                  value={crowdedExposure}
                  onChange={setCrowdedExposure}
                />
                <ToggleField
                  label="Healthcare worker exposure"
                  value={healthcareWorkerExposure}
                  onChange={setHealthcareWorkerExposure}
                />
                <ToggleField
                  label="Prior TB history"
                  value={priorTb}
                  onChange={setPriorTb}
                />
                <ToggleField
                  label="Failed/interrupted prior TB treatment"
                  value={failedPriorTreatment}
                  onChange={setFailedPriorTreatment}
                />
              </SectionCard>

              <SectionCard title="Confirmatory Test Access" eyebrow="Step 4">
                <ToggleField
                  label="GeneXpert available"
                  value={geneXpertAvailable}
                  onChange={setGeneXpertAvailable}
                />
                <ToggleField
                  label="Sputum smear microscopy available"
                  value={sputumSmearAvailable}
                  onChange={setSputumSmearAvailable}
                />
                <ToggleField
                  label="Chest X-ray available"
                  value={chestXrayAvailable}
                  onChange={setChestXrayAvailable}
                />
              </SectionCard>

              <SectionCard
                title="Live Triage"
                eyebrow="Preview"
                trailing={
                  hasClinicalInput ? (
                    <RiskBadge level={draftAssessment.level} compact />
                  ) : null
                }
              >
                <Text style={styles.previewScore}>
                  Score {draftAssessment.score}
                </Text>
                <Text style={styles.previewText}>
                  {hasClinicalInput
                    ? draftAssessment.guidance
                    : "Select symptoms or risk factors to preview the risk level before saving."}
                </Text>
                {draftAssessment.redFlags.length > 0 ? (
                  <View style={styles.previewAlert}>
                    <Text style={styles.previewAlertTitle}>Red flag</Text>
                    <Text style={styles.previewAlertText}>
                      {draftAssessment.redFlags[0]}
                    </Text>
                  </View>
                ) : null}
                {draftAssessment.recommendedTests.length > 0 ? (
                  <Text style={styles.previewTests}>
                    Checks: {draftAssessment.recommendedTests.join(", ")}
                  </Text>
                ) : null}
              </SectionCard>

              <SectionCard title="Notes" eyebrow="Optional">
                <FormRow label="Additional notes">
                  <TextInput
                    value={notes}
                    onChangeText={setNotes}
                    placeholder="Follow-up plan, observations..."
                    placeholderTextColor={colors.faint}
                    style={[styles.input, styles.textArea]}
                    multiline
                  />
                </FormRow>
              </SectionCard>

              <View style={styles.actions}>
                <ActionButton
                  label={
                    saving
                      ? "Saving"
                      : isEditing
                        ? "Save changes"
                        : "Evaluate TB risk"
                  }
                  icon="checkmark-circle-outline"
                  onPress={handleSubmit}
                  loading={saving}
                />
                <ActionButton
                  label={isEditing ? "Restore saved" : "Reset"}
                  icon="refresh-outline"
                  onPress={() => {
                    if (isEditing && recordId) {
                      getScreeningById(recordId).then((record) => {
                        if (record) {
                          applyRecord(record);
                        }
                      });
                      return;
                    }
                    resetForm();
                  }}
                  disabled={saving}
                  variant="secondary"
                />
              </View>
            </View>
          </View>
        </ScrollView>
      </ScreenShell>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  centered: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.background,
  },
  loadingText: {
    color: colors.muted,
    marginTop: 10,
  },
  content: {
    paddingBottom: 32,
  },
  responsiveRow: {
    gap: 0,
  },
  responsiveRowWide: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 16,
  },
  mainColumn: {
    flex: 1.35,
  },
  sideColumn: {
    flex: 1,
  },
  twoColumn: {
    gap: 0,
  },
  twoColumnWide: {
    flexDirection: "row",
    gap: 12,
  },
  fieldColumn: {
    flex: 1,
  },
  input: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 11,
    color: colors.text,
    backgroundColor: colors.background,
    fontSize: 15,
  },
  textArea: {
    minHeight: 108,
    textAlignVertical: "top",
  },
  segmented: {
    flexDirection: "row",
    backgroundColor: colors.background,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: "hidden",
    minHeight: 46,
  },
  segment: {
    flex: 1,
    paddingVertical: 12,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.background,
  },
  segmentPressed: {
    opacity: 0.8,
  },
  segmentActive: {
    backgroundColor: colors.primary,
  },
  segmentText: {
    color: colors.muted,
    fontWeight: "800",
    fontSize: 13,
  },
  segmentTextActive: {
    color: "#ffffff",
    fontWeight: "900",
    fontSize: 13,
  },
  previewScore: {
    color: colors.text,
    fontSize: 26,
    fontWeight: "900",
    marginBottom: 8,
  },
  previewText: {
    color: colors.muted,
    fontSize: 14,
    lineHeight: 21,
  },
  previewAlert: {
    backgroundColor: colors.dangerSoft,
    borderRadius: 8,
    padding: 12,
    marginTop: 12,
  },
  previewAlertTitle: {
    color: colors.danger,
    fontSize: 12,
    fontWeight: "900",
    textTransform: "uppercase",
    marginBottom: 4,
  },
  previewAlertText: {
    color: colors.danger,
    fontWeight: "800",
    lineHeight: 20,
  },
  previewTests: {
    color: colors.primaryDark,
    fontSize: 13,
    fontWeight: "800",
    lineHeight: 19,
    marginTop: 12,
  },
  actions: {
    gap: 10,
    marginBottom: 18,
  },
});
