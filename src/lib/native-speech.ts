import { Capacitor, registerPlugin } from "@capacitor/core";

type NativeSpeechResult = {
  cancelled: boolean;
  transcript: string;
};

const NativeSpeech = registerPlugin<{
  recognize(options: { language: string }): Promise<NativeSpeechResult>;
}>("NativeSpeech");

export function isAndroidNativeSpeechAvailable(): boolean {
  return Capacitor.getPlatform() === "android";
}

export function recognizeNativeSpeech(language: string): Promise<NativeSpeechResult> {
  if (!isAndroidNativeSpeechAvailable()) {
    return Promise.reject(new Error("Native speech recognition is only available in the Android app."));
  }
  return NativeSpeech.recognize({ language });
}
