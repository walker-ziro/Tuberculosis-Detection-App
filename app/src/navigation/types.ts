import { NavigatorScreenParams } from "@react-navigation/native";

export type RootStackParamList = {
  Welcome: undefined;
  Tabs: NavigatorScreenParams<TabsParamList> | undefined;
  ScreeningResult: { recordId: number };
  EditScreening: { recordId: number };
};

export type TabsParamList = {
  Screening: undefined;
  History: undefined;
  Reports: undefined;
  Settings: undefined;
  About: undefined;
};
