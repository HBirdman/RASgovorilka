// android-app/app/src/main/java/com/hbirdman/rasgovorilka/TtsBridge.java
package com.hbirdman.rasgovorilka;

import android.os.Bundle;
import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;
import android.speech.tts.Voice;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;

import org.json.JSONArray;
import org.json.JSONObject;

import java.util.Locale;
import java.util.Set;

/**
 * Мост между PWA (Web Speech API недоступен в Android WebView)
 * и системным движком озвучки Android (TextToSpeech).
 * Доступен в JS как window.AndroidTts.
 */
public class TtsBridge {

    private final WebView webView;
    private TextToSpeech tts;
    private volatile boolean ready = false;
    private volatile boolean speaking = false;

    public TtsBridge(WebView webView) {
        this.webView = webView;
        tts = new TextToSpeech(webView.getContext(), status -> {
            if (status == TextToSpeech.SUCCESS) {
                try {
                    tts.setLanguage(Locale.forLanguageTag("ru-RU"));
                } catch (Exception ignored) {
                    // язык не задан — будет голос по умолчанию
                }
                tts.setOnUtteranceProgressListener(new UtteranceProgressListener() {
                    @Override
                    public void onStart(String utteranceId) {
                        // не используется
                    }

                    @Override
                    public void onDone(String utteranceId) {
                        utteranceFinished();
                    }

                    @Override
                    @SuppressWarnings("deprecation")
                    public void onError(String utteranceId) {
                        utteranceFinished();
                    }

                    @Override
                    public void onError(String utteranceId, int errorCode) {
                        utteranceFinished();
                    }
                });
                ready = true;
            }
        });
    }

    @JavascriptInterface
    public boolean isReady() {
        return ready;
    }

    @JavascriptInterface
    public boolean isSpeaking() {
        return speaking;
    }

    /** Список голосов системного движка: [{name, lang}, ...] */
    @JavascriptInterface
    public String getVoicesJson() {
        JSONArray arr = new JSONArray();
        try {
            if (tts != null && ready) {
                Set<Voice> voices = tts.getVoices();
                if (voices != null) {
                    for (Voice v : voices) {
                        JSONObject o = new JSONObject();
                        o.put("name", v.getName());
                        o.put("lang", v.getLocale() != null ? v.getLocale().toLanguageTag() : "");
                        arr.put(o);
                    }
                }
            }
        } catch (Exception ignored) {
            // пустой список — не критично
        }
        return arr.toString();
    }

    /**
     * Озвучить текст. По завершении JS получит вызов window.__rasTtsDone(id).
     *
     * @param utteranceId идентификатор фразы (для сопоставления с колбэком)
     * @param text        текст
     * @param rate        скорость (1 — обычная)
     * @param pitch       высота голоса (1 — обычная)
     * @param voiceName   имя системного голоса (пусто — по умолчанию)
     */
    @JavascriptInterface
    public void speak(String utteranceId, String text, float rate, float pitch, String voiceName) {
        if (tts == null || !ready || text == null || text.trim().isEmpty()) return;

        speaking = true;
        try {
            tts.setSpeechRate(clamp(rate, 0.5f, 2.5f));
        } catch (Exception ignored) {
        }
        try {
            tts.setPitch(clamp(pitch, 0.5f, 2f));
        } catch (Exception ignored) {
        }

        if (voiceName != null && !voiceName.isEmpty()) {
            try {
                Set<Voice> voices = tts.getVoices();
                if (voices != null) {
                    for (Voice v : voices) {
                        if (voiceName.equals(v.getName())) {
                            tts.setVoice(v);
                            break;
                        }
                    }
                }
            } catch (Exception ignored) {
            }
        }

        Bundle params = new Bundle();
        params.putString(TextToSpeech.Engine.KEY_PARAM_UTTERANCE_ID, utteranceId);
        int result = tts.speak(text, TextToSpeech.QUEUE_FLUSH, params, utteranceId);
        if (result != TextToSpeech.SUCCESS) {
            speaking = false;
        }
    }

    @JavascriptInterface
    public void stop() {
        speaking = false;
        if (tts != null && ready) {
            try {
                tts.stop();
            } catch (Exception ignored) {
            }
        }
    }

    private void utteranceFinished() {
        speaking = false;
        if (webView == null) return;
        webView.post(() -> {
            if (webView != null) {
                webView.evaluateJavascript(
                        "window.__rasTtsDone && window.__rasTtsDone()", null);
            }
        });
    }

    private static float clamp(float v, float min, float max) {
        if (Float.isNaN(v)) return min;
        return Math.max(min, Math.min(max, v));
    }

    public void shutdown() {
        if (tts != null) {
            try {
                tts.stop();
                tts.shutdown();
            } catch (Exception ignored) {
            }
            tts = null;
        }
        ready = false;
    }
}