package com.threepurple.fortresscave;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.Paint;
import android.graphics.RectF;
import android.graphics.Typeface;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.view.MotionEvent;
import android.view.View;
import android.view.WindowManager;
import android.webkit.MimeTypeMap;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;

import androidx.webkit.WebViewAssetLoader;

import java.io.BufferedReader;
import java.io.IOException;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.net.HttpURLConnection;
import java.net.URL;

public final class MainActivity extends Activity {
    private static final String LOCAL_URL = "https://appassets.androidplatform.net/index.html";
    private static final String LIVE_URL = "https://threepurple.github.io/fortress-cave/";
    private final Handler handler = new Handler(Looper.getMainLooper());
    private WebView webView;
    private LoadingView loadingView;
    private WebViewAssetLoader assetLoader;
    private boolean checkingLatest;
    private boolean onlineChosen;
    private boolean fallbackChosen;
    private long liveLoadStarted;

    @SuppressLint("SetJavaScriptEnabled")
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        getWindow().setStatusBarColor(Color.BLACK);
        getWindow().setNavigationBarColor(Color.BLACK);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);

        assetLoader = new WebViewAssetLoader.Builder()
                .addPathHandler("/assets/", path -> {
                    try {
                        InputStream stream = getAssets().open("assets/" + path);
                        String extension = MimeTypeMap.getFileExtensionFromUrl(path);
                        String mime = MimeTypeMap.getSingleton().getMimeTypeFromExtension(extension);
                        return new WebResourceResponse(mime == null ? "application/octet-stream" : mime, null, stream);
                    } catch (IOException error) {
                        return null;
                    }
                })
                .addPathHandler("/", new WebViewAssetLoader.AssetsPathHandler(this))
                .build();

        webView = new WebView(this);
        webView.setBackgroundColor(Color.rgb(8, 10, 14));
        webView.setOverScrollMode(View.OVER_SCROLL_NEVER);
        WebSettings settings = webView.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setDatabaseEnabled(true);
        settings.setMediaPlaybackRequiresUserGesture(false);
        settings.setSupportZoom(false);
        settings.setBuiltInZoomControls(false);
        settings.setDisplayZoomControls(false);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setJavaScriptCanOpenWindowsAutomatically(false);
        settings.setCacheMode(WebSettings.LOAD_NO_CACHE);
        webView.setWebChromeClient(new WebChromeClient() {
            @Override public void onProgressChanged(WebView view, int progress) {
                if (loadingView != null) loadingView.setWebProgress(progress);
            }
        });
        webView.setWebViewClient(new WebViewClient() {
            @Override public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                return assetLoader.shouldInterceptRequest(request.getUrl());
            }

            @Override public void onPageFinished(WebView view, String url) {
                if (url.startsWith(LIVE_URL)) {
                    onlineChosen = true;
                    liveLoadStarted = System.currentTimeMillis();
                    waitForWebSplash();
                } else if (url.startsWith(LOCAL_URL)) {
                    if (fallbackChosen) {
                        if (loadingView != null) loadingView.finishLoading(false);
                    } else if (!checkingLatest && !onlineChosen) {
                        checkForLatestGame();
                    }
                }
            }

            @Override public void onReceivedError(WebView view, WebResourceRequest request, WebResourceError error) {
                if (!request.isForMainFrame()) return;
                String failedUrl = request.getUrl().toString();
                if (failedUrl.startsWith(LIVE_URL) && !fallbackChosen) {
                    fallbackChosen = true;
                    onlineChosen = false;
                    runOnUiThread(() -> {
                        if (loadingView != null) loadingView.setMessage("Sem ligação com a versão online. Abrindo a versão incluída no APK…");
                        webView.loadUrl(LOCAL_URL);
                    });
                } else if (failedUrl.startsWith(LOCAL_URL) && loadingView != null) {
                    loadingView.showError("Não consegui abrir nem a versão deste APK. Toca para tentar de novo.");
                }
            }
        });

        FrameLayout root = new FrameLayout(this);
        root.setBackgroundColor(Color.rgb(5, 7, 9));
        root.addView(webView, new FrameLayout.LayoutParams(-1, -1));
        loadingView = new LoadingView();
        root.addView(loadingView, new FrameLayout.LayoutParams(-1, -1));
        setContentView(root);
        webView.loadUrl(LOCAL_URL);
    }


    private void waitForWebSplash() {
        if (webView == null || !onlineChosen) return;
        webView.evaluateJavascript(
                "(()=>{const s=document.getElementById('bootSplash');if(s?.classList.contains('boot-failed'))return 'error';if(window.__fcBootReady===true||!s)return 'ready';return 'loading'})()",
                state -> {
                    if (!onlineChosen || loadingView == null) return;
                    if ("\"ready\"".equals(state)) {
                        loadingView.finishLoading(true);
                    } else if ("\"error\"".equals(state)) {
                        loadingView.showError("A versão online encontrou um erro ao carregar. Toca para tentar de novo.");
                    } else if (System.currentTimeMillis() - liveLoadStarted > 20000) {
                        loadingView.finishLoading(true);
                    } else {
                        handler.postDelayed(this::waitForWebSplash, 250);
                    }
                }
        );
    }

    private void checkForLatestGame() {
        if (checkingLatest || onlineChosen || fallbackChosen) return;
        checkingLatest = true;
        if (loadingView != null) loadingView.setMessage("Procurando atualizações do jogo…");
        new Thread(() -> {
            boolean available = false;
            HttpURLConnection connection = null;
            try {
                connection = (HttpURLConnection) new URL(LIVE_URL + "?android-check=" + System.currentTimeMillis()).openConnection();
                connection.setRequestMethod("GET");
                connection.setConnectTimeout(3000);
                connection.setReadTimeout(3000);
                connection.setInstanceFollowRedirects(true);
                connection.setRequestProperty("Cache-Control", "no-cache");
                int code = connection.getResponseCode();
                if (code >= 200 && code < 300) {
                    try (BufferedReader reader = new BufferedReader(new InputStreamReader(connection.getInputStream()))) {
                        char[] buffer = new char[2048];
                        StringBuilder sample = new StringBuilder();
                        int count;
                        while ((count = reader.read(buffer)) != -1 && sample.length() < 12000) sample.append(buffer, 0, count);
                        available = sample.toString().contains("FORTRESS CAVE");
                    }
                }
            } catch (Exception ignored) {
                available = false;
            } finally {
                if (connection != null) connection.disconnect();
            }
            final boolean useOnline = available;
            runOnUiThread(() -> {
                checkingLatest = false;
                if (useOnline) {
                    onlineChosen = true;
                    if (loadingView != null) loadingView.setMessage("Atualizando o conteúdo do jogo…");
                    webView.loadUrl(LIVE_URL + "?android-live=" + System.currentTimeMillis());
                } else if (loadingView != null) {
                    loadingView.finishLoading(false);
                }
            });
        }, "Fortress-Cave-update-check").start();
    }

    @Override @SuppressWarnings("deprecation")
    public void onBackPressed() {
        if (webView == null) { finish(); return; }
        webView.evaluateJavascript(
                "(()=>{const a=document.getElementById('arenaMode');if(a&&a.classList.contains('show')){document.getElementById('leaveArena')?.click();return true}const p=document.getElementById('pauseBtn');if(p){p.click();return true}return false})()",
                value -> { if ("false".equals(value)) finish(); }
        );
    }

    @Override protected void onResume() {
        super.onResume(); hideSystemUi(); if (webView != null) webView.onResume();
    }
    @SuppressWarnings("deprecation") private void hideSystemUi() {
        getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
                | View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION
                | View.SYSTEM_UI_FLAG_LAYOUT_STABLE);
    }
    @Override protected void onPause() { if (webView != null) webView.onPause(); super.onPause(); }
    @Override protected void onDestroy() {
        handler.removeCallbacksAndMessages(null);
        if (webView != null) { webView.loadUrl("about:blank"); webView.destroy(); webView = null; }
        super.onDestroy();
    }

    private final class LoadingView extends View {
        private final Paint paint = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final long started = System.currentTimeMillis();
        private final Bitmap logo = decodeLogo();
        private final Bitmap faceRight = loadAsset("assets/threepurple/boot-head-right.png");
        private final Bitmap faceFront = loadAsset("assets/threepurple/boot-head-front.png");
        private final Bitmap faceError = loadAsset("assets/threepurple/boot-head-error.png");
        private final String[] tips = {"Dica: melhore o equipamento na forja antes de avançar.",
                "Multiplayer ausente para correções. A campanha solo continua disponível.",
                "Se houver internet, o jogo procura a versão mais recente ao abrir.",
                "Sem internet? O APK ainda inclui uma versão jogável da expedição."};
        private float webProgress;
        private float progress;
        private float lastDrawnProgress = -1f;
        private long lastMovedAt = System.currentTimeMillis();
        private boolean finished;
        private boolean error;
        private boolean onlineVersion;
        private String message = "Carregando o jogo…";

        LoadingView() {
            super(MainActivity.this);
            setLayerType(View.LAYER_TYPE_SOFTWARE, null);
            setOnTouchListener((view, event) -> {
                if (event.getAction() == MotionEvent.ACTION_UP && error) {
                    error = false; finished = false; progress = 0; webProgress = 0;
                    message = "Tentando carregar de novo…";
                    boolean retryOnline = onlineChosen;
                    fallbackChosen = false; onlineChosen = false; checkingLatest = false;
                    invalidate();
                    webView.loadUrl(retryOnline ? LIVE_URL + "?android-live=" + System.currentTimeMillis() : LOCAL_URL);
                    return true;
                }
                return true;
            });
        }
        private Bitmap decodeLogo() {
            try { return BitmapFactory.decodeStream(getAssets().open("assets/threepurple/splash-logo.png")); }
            catch (Exception ignored) { return BitmapFactory.decodeResource(getResources(), R.drawable.ic_launcher_foreground); }
        }
        private Bitmap loadAsset(String path) {
            try (InputStream input = getAssets().open(path)) { return BitmapFactory.decodeStream(input); }
            catch (Exception ignored) { return null; }
        }
        void setWebProgress(int value) { webProgress = Math.max(webProgress, Math.min(.88f, .18f + value / 100f * .70f)); invalidate(); }
        void setMessage(String value) { message = value; invalidate(); }
        void finishLoading(boolean useOnline) {
            onlineVersion = useOnline; finished = true; error = false; progress = 1f; invalidate();
            handler.postDelayed(() -> { if (!error) setVisibility(GONE); }, 700);
        }
        void showError(String value) { error = true; finished = false; message = value; invalidate(); }

        @Override protected void onDraw(Canvas canvas) {
            super.onDraw(canvas);
            float w=getWidth(),h=getHeight(),center=w/2f;
            if (!finished && !error) progress=Math.max(progress,Math.min(.92f,(System.currentTimeMillis()-started)/8500f*.88f));
            progress=Math.max(progress,webProgress);
            if (progress > lastDrawnProgress + .0001f) { lastDrawnProgress=progress; lastMovedAt=System.currentTimeMillis(); }
            boolean stopped = finished || System.currentTimeMillis()-lastMovedAt > 500;
            canvas.drawColor(Color.rgb(6,8,10));
            paint.setShader(new android.graphics.RadialGradient(center,h*.36f,Math.max(w,h)*.72f,
                    new int[]{Color.rgb(38,44,43),Color.rgb(6,8,10)},null,android.graphics.Shader.TileMode.CLAMP));
            canvas.drawRect(0,0,w,h,paint);paint.setShader(null);
            float logoSize=Math.min(112,w*.27f),logoY=h*.13f;
            if(logo!=null){paint.setFilterBitmap(false);canvas.drawBitmap(logo,null,new RectF(center-logoSize/2,logoY,center+logoSize/2,logoY+logoSize),paint);}
            paint.setTextAlign(Paint.Align.CENTER);paint.setTypeface(Typeface.create("monospace",Typeface.BOLD));paint.setTextSize(Math.min(27,w*.075f));paint.setColor(Color.rgb(228,191,105));
            canvas.drawText("FORTRESS CAVE",center,logoY+logoSize+36,paint);
            paint.setTypeface(Typeface.MONOSPACE);paint.setTextSize(11);paint.setColor(Color.rgb(190,198,190));
            String tip=tips[(int)((System.currentTimeMillis()-started)/2300%tips.length)];canvas.drawText(tip,center,h*.43f,paint);
            paint.setColor(Color.rgb(220,202,150));canvas.drawText(onlineVersion?"Conteúdo mais recente carregado":"Campanha solo · multiplayer em correção",center,h*.43f+22,paint);
            paint.setTypeface(Typeface.create("monospace",Typeface.BOLD));paint.setTextSize(11);paint.setColor(error?Color.rgb(240,105,97):Color.rgb(128,224,195));
            canvas.drawText(error?"ERRO · TOQUE PARA TENTAR DE NOVO":message.toUpperCase(),center,h*.57f,paint);
            float left=w*.12f,right=w*.88f,y=h*.72f,barHeight=7;
            paint.setColor(Color.rgb(36,40,39));canvas.drawRoundRect(new RectF(left,y-barHeight/2,right,y+barHeight/2),5,5,paint);
            paint.setColor(error?Color.rgb(184,67,59):Color.rgb(83,193,158));canvas.drawRoundRect(new RectF(left,y-barHeight/2,left+(right-left)*progress,y+barHeight/2),5,5,paint);
            for(int i=1;i<=7;i++){float x=left+(right-left)*Math.max(0,progress-i*.027f),bob=(float)Math.sin(System.currentTimeMillis()/130.0+i)*3;paint.setColor(error?Color.rgb(180,67,60):Color.rgb(106,222,183));canvas.drawCircle(x,y-9+bob,3.5f,paint);}
            Bitmap face=error?faceError:stopped?faceFront:faceRight;
            if(face!=null){paint.setFilterBitmap(false);float fh=58,fw=fh*face.getWidth()/face.getHeight(),hx=left+(right-left)*progress;hx=Math.max(left,Math.min(right,hx));canvas.drawBitmap(face,null,new RectF(hx-fw/2,y-fh/2-10,hx+fw/2,y+fh/2-10),paint);}
            paint.setTypeface(Typeface.MONOSPACE);paint.setTextSize(10);paint.setColor(Color.rgb(175,184,178));
            canvas.drawText(error?"O personagem está furioso. Toca para recarregar.":finished?"100% · PRONTO":"CARREGANDO…",center,y+44,paint);
            paint.setColor(Color.rgb(130,138,132));canvas.drawText("THREE PURPLE · FORTRESS CAVE",center,h*.91f,paint);
            if(!finished&&!error)postInvalidateDelayed(45);
        }
    }
}
