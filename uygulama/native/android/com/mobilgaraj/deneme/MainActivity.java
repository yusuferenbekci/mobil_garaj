package com.mobilgaraj.deneme;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(MobilGarajPdfPlugin.class);
        super.onCreate(savedInstanceState);
    }
}
