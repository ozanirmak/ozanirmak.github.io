package io.github.ozanirmak.faturasiniri;

import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Color;
import android.graphics.Rect;
import android.util.Base64;
import android.view.View;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.google.mlkit.vision.common.InputImage;
import com.google.mlkit.vision.text.Text;
import com.google.mlkit.vision.text.TextRecognition;
import com.google.mlkit.vision.text.TextRecognizer;
import com.google.mlkit.vision.text.latin.TextRecognizerOptions;

/** Sayaç fotoğrafındaki yazı satırlarını cihaz içinde okur. Hangi satırın endeks olduğuna web tarafı karar verir. */
@CapacitorPlugin(name = "SayacOku")
public class SayacOkuPlugin extends Plugin {

    /** Sistem çubuklarının arkasında görünen pencere rengi. */
    @PluginMethod
    public void zemin(PluginCall call) {
        int renk;
        try {
            renk = Color.parseColor(call.getString("renk", ""));
        } catch (RuntimeException e) {
            call.reject("Renk anlaşılamadı");
            return;
        }
        getActivity().runOnUiThread(() -> {
            ((View) getBridge().getWebView().getParent()).setBackgroundColor(renk);
            call.resolve();
        });
    }

    @PluginMethod
    public void oku(PluginCall call) {
        Bitmap bitmap = null;
        try {
            byte[] veri = Base64.decode(call.getString("resim", ""), Base64.DEFAULT);
            bitmap = BitmapFactory.decodeByteArray(veri, 0, veri.length);
        } catch (IllegalArgumentException ignored) {}
        if (bitmap == null) {
            call.reject("Resim açılamadı");
            return;
        }
        TextRecognizer okuyucu = TextRecognition.getClient(TextRecognizerOptions.DEFAULT_OPTIONS);
        okuyucu
            .process(InputImage.fromBitmap(bitmap, 0))
            .addOnSuccessListener(sonuc -> {
                JSArray satirlar = new JSArray();
                for (Text.TextBlock blok : sonuc.getTextBlocks()) for (Text.Line satir : blok.getLines()) {
                    Rect k = satir.getBoundingBox();
                    if (k == null) continue;
                    JSObject o = new JSObject();
                    o.put("metin", satir.getText());
                    o.put("x", k.left);
                    o.put("y", k.top);
                    o.put("g", k.width());
                    o.put("h", k.height());
                    satirlar.put(o);
                }
                JSObject cevap = new JSObject();
                cevap.put("satirlar", satirlar);
                call.resolve(cevap);
            })
            .addOnFailureListener(e -> call.reject("Okunamadı", e))
            .addOnCompleteListener(t -> okuyucu.close());
    }
}
