package app.vercel.sakaluosstudent;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.speech.RecognizerIntent;

import androidx.activity.result.ActivityResult;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.util.ArrayList;
import java.util.Locale;

@CapacitorPlugin(name = "NativeSpeech")
public class NativeSpeechPlugin extends Plugin {
    @PluginMethod
    public void recognize(PluginCall call) {
        String language = call.getString("language", "en-US");
        if (language == null || Locale.forLanguageTag(language).getLanguage().isEmpty()) {
            call.reject("Choose a supported speech language and try again.");
            return;
        }

        Intent intent = new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH);
        intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM);
        intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE, language);
        intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE_PREFERENCE, language);
        intent.putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 1);
        intent.putExtra(RecognizerIntent.EXTRA_PROMPT, "Speak your question for Student OS");
        intent.putExtra(RecognizerIntent.EXTRA_CALLING_PACKAGE, getContext().getPackageName());

        try {
            startActivityForResult(call, intent, "recognitionResultCallback");
        } catch (ActivityNotFoundException error) {
            call.reject("No speech recognition service is available on this device. Install or enable a speech service and try again.", error);
        }
    }

    @ActivityCallback
    public void recognitionResultCallback(PluginCall call, ActivityResult result) {
        if (call == null) return;
        if (result.getResultCode() != Activity.RESULT_OK || result.getData() == null) {
            JSObject response = new JSObject();
            response.put("cancelled", true);
            response.put("transcript", "");
            call.resolve(response);
            return;
        }

        ArrayList<String> matches = result.getData()
            .getStringArrayListExtra(RecognizerIntent.EXTRA_RESULTS);
        JSObject response = new JSObject();
        response.put("cancelled", false);
        response.put("transcript", matches == null || matches.isEmpty() ? "" : matches.get(0));
        call.resolve(response);
    }
}
