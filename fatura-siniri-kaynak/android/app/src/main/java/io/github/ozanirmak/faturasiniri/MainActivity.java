package io.github.ozanirmak.faturasiniri;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(SayacOkuPlugin.class);
        super.onCreate(savedInstanceState);
    }
}
