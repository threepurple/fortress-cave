package com.threepurple.fortresscave;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.Paint;
import android.graphics.RectF;
import android.graphics.drawable.GradientDrawable;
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
import android.widget.Button;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;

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
    private FrameLayout appRoot;
    private FrameLayout libraryHost;
    private boolean gameActive;
    private boolean gameLoaded;
    private boolean battleDetailShowing;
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

        appRoot = new FrameLayout(this);
        appRoot.setBackgroundColor(Color.rgb(5, 7, 9));
        webView.setVisibility(View.GONE);
        appRoot.addView(webView, new FrameLayout.LayoutParams(-1, -1));
        loadingView = new LoadingView();
        loadingView.setVisibility(View.GONE);
        appRoot.addView(loadingView, new FrameLayout.LayoutParams(-1, -1));
        libraryHost = new FrameLayout(this);
        libraryHost.setBackgroundColor(Color.rgb(15, 18, 22));
        libraryHost.addView(buildLibraryView(), new FrameLayout.LayoutParams(-1, -1));
        appRoot.addView(libraryHost, new FrameLayout.LayoutParams(-1, -1));
        setContentView(appRoot);
    }


    private int dp(float value) { return (int) (value * getResources().getDisplayMetrics().density + 0.5f); }

    private GradientDrawable panel(int color, int stroke) {
        GradientDrawable shape = new GradientDrawable();
        shape.setColor(color);
        shape.setCornerRadius(dp(14));
        if (stroke != 0) shape.setStroke(dp(1), stroke);
        return shape;
    }

    private TextView label(String value, float size, int color, boolean bold) {
        TextView text = new TextView(this);
        text.setText(value);
        text.setTextSize(size);
        text.setTextColor(color);
        text.setGravity(android.view.Gravity.CENTER_VERTICAL);
        text.setTypeface(bold ? Typeface.create("sans-serif", Typeface.BOLD) : Typeface.create("sans-serif", Typeface.NORMAL));
        return text;
    }

    private void addGap(LinearLayout parent, int height) {
        View gap = new View(this);
        parent.addView(gap, new LinearLayout.LayoutParams(1, dp(height)));
    }

    private Bitmap launcherImage(String name) {
        try (InputStream input = getAssets().open("launcher/" + name)) { return BitmapFactory.decodeStream(input); }
        catch (Exception ignored) { return null; }
    }

    private View buildLibraryView() {
        ScrollView scroll = new ScrollView(this);
        scroll.setFillViewport(true);
        scroll.setBackgroundColor(Color.rgb(15, 18, 22));
        LinearLayout page = new LinearLayout(this);
        page.setOrientation(LinearLayout.VERTICAL);
        page.setPadding(dp(20), dp(18), dp(20), dp(28));
        scroll.addView(page, new ScrollView.LayoutParams(-1, -2));

        LinearLayout brand = new LinearLayout(this);
        brand.setGravity(android.view.Gravity.CENTER_VERTICAL);
        brand.setOrientation(LinearLayout.HORIZONTAL);
        ImageView logo = new ImageView(this);
        Bitmap mark = launcherImage("threepurple-logo.png");
        if (mark != null) logo.setImageBitmap(mark);
        logo.setScaleType(ImageView.ScaleType.FIT_CENTER);
        brand.addView(logo, new LinearLayout.LayoutParams(dp(56), dp(56)));
        LinearLayout wordmark = new LinearLayout(this);
        wordmark.setOrientation(LinearLayout.VERTICAL);
        wordmark.setPadding(dp(12), 0, 0, 0);
        TextView brandName = label("THREE PURPLE", 16, Color.rgb(224, 185, 255), true);
        brandName.setTypeface(Typeface.MONOSPACE, Typeface.BOLD);
        wordmark.addView(brandName);
        TextView brandSub = label("BIBLIOTECA DE JOGOS", 10, Color.rgb(154, 164, 171), true);
        wordmark.addView(brandSub);
        brand.addView(wordmark, new LinearLayout.LayoutParams(0, -2, 1));
        page.addView(brand);

        addGap(page, 24);
        TextView heading = label("Tua biblioteca", 25, Color.rgb(245, 241, 232), true);
        page.addView(heading);
        TextView subtitle = label("Os jogos da Three Purple, num só lugar.", 13, Color.rgb(161, 170, 174), false);
        page.addView(subtitle);
        addGap(page, 18);

        LinearLayout featured = new LinearLayout(this);
        featured.setOrientation(LinearLayout.VERTICAL);
        featured.setPadding(dp(18), dp(18), dp(18), dp(17));
        featured.setBackground(panel(Color.rgb(28, 32, 37), Color.rgb(88, 77, 107)));
        TextView featuredTag = label("DESTAQUE · CAMPANHA SOLO", 10, Color.rgb(229, 193, 112), true);
        featuredTag.setTypeface(Typeface.MONOSPACE, Typeface.BOLD);
        featured.addView(featuredTag);
        addGap(featured, 6);
        TextView featuredTitle = label("FORTRESS CAVE", 22, Color.rgb(245, 235, 210), true);
        featuredTitle.setTypeface(Typeface.MONOSPACE, Typeface.BOLD);
        featured.addView(featuredTitle);
        TextView featuredText = label("Sobrevive, fortalece o posto e segue o sinal.", 12, Color.rgb(193, 199, 198), false);
        featured.addView(featuredText);
        addGap(featured, 14);
        Button playFeatured = new Button(this);
        playFeatured.setText("▶  JOGAR FORTRESS CAVE");
        playFeatured.setTextColor(Color.rgb(23, 20, 17));
        playFeatured.setTextSize(12);
        playFeatured.setTypeface(Typeface.MONOSPACE, Typeface.BOLD);
        playFeatured.setBackground(panel(Color.rgb(218, 169, 83), 0));
        featured.addView(playFeatured, new LinearLayout.LayoutParams(-1, dp(48)));
        playFeatured.setOnClickListener(v -> launchFortress());
        page.addView(featured, new LinearLayout.LayoutParams(-1, -2));

        addGap(page, 23);
        TextView allGames = label("Todos os jogos", 18, Color.rgb(240, 239, 230), true);
        page.addView(allGames);
        addGap(page, 10);
        page.addView(gameCard("Fortress Cave", "FPS retrô · exploração · campanha solo", "fortress-cover.png", "DISPONÍVEL", false,
                this::launchFortress));
        addGap(page, 12);
        page.addView(gameCard("Battle draw: ww2", "Fuga pelos telhados de Berlim em um mundo cartoon.", "battle-draw-cover.jpg", "EM BREVE · COMING SOON", true,
                this::showBattleDetails));
        addGap(page, 18);
        TextView footer = label("Fortress Cave atualiza pelo launcher. Battle draw: ww2 está em desenvolvimento.", 11, Color.rgb(129, 140, 145), false);
        page.addView(footer);
        return scroll;
    }

    private View gameCard(String title, String summary, String artName, String state, boolean soon, Runnable onClick) {
        LinearLayout card = new LinearLayout(this);
        card.setOrientation(LinearLayout.VERTICAL);
        card.setPadding(dp(12), dp(12), dp(12), dp(12));
        card.setBackground(panel(Color.rgb(26, 30, 34), Color.rgb(53, 60, 65)));
        ImageView cover = new ImageView(this);
        Bitmap art = launcherImage(artName);
        if (art != null) cover.setImageBitmap(art);
        cover.setScaleType(ImageView.ScaleType.CENTER_CROP);
        cover.setBackground(panel(Color.rgb(38, 43, 50), 0));
        card.addView(cover, new LinearLayout.LayoutParams(-1, dp(148)));
        addGap(card, 10);
        TextView name = label(title, 16, Color.rgb(245, 241, 232), true);
        card.addView(name);
        addGap(card, 3);
        TextView description = label(summary, 12, Color.rgb(162, 171, 174), false);
        card.addView(description);
        addGap(card, 11);
        LinearLayout bottom = new LinearLayout(this);
        bottom.setGravity(android.view.Gravity.CENTER_VERTICAL);
        TextView badge = label(state, 10, soon ? Color.rgb(255, 204, 119) : Color.rgb(150, 222, 174), true);
        badge.setTypeface(Typeface.MONOSPACE, Typeface.BOLD);
        bottom.addView(badge, new LinearLayout.LayoutParams(0, -2, 1));
        TextView arrow = label(soon ? "›" : "▶", 19, Color.rgb(227, 194, 116), true);
        arrow.setGravity(android.view.Gravity.CENTER);
        bottom.addView(arrow, new LinearLayout.LayoutParams(dp(34), dp(32)));
        card.addView(bottom);
        card.setOnClickListener(v -> onClick.run());
        card.setFocusable(true);
        return card;
    }

    private void showBattleDetails() {
        if (libraryHost == null) return;
        battleDetailShowing = true;
        libraryHost.removeAllViews();
        ScrollView scroll = new ScrollView(this);
        scroll.setFillViewport(true);
        scroll.setBackgroundColor(Color.rgb(15, 18, 22));
        LinearLayout page = new LinearLayout(this);
        page.setOrientation(LinearLayout.VERTICAL);
        page.setPadding(dp(20), dp(18), dp(20), dp(26));
        scroll.addView(page, new ScrollView.LayoutParams(-1, -2));
        Button back = new Button(this);
        back.setText("←  BIBLIOTECA");
        back.setTextColor(Color.rgb(232, 228, 218));
        back.setTextSize(11);
        back.setTypeface(Typeface.MONOSPACE, Typeface.BOLD);
        back.setBackground(panel(Color.rgb(36, 42, 47), Color.rgb(75, 82, 86)));
        page.addView(back, new LinearLayout.LayoutParams(-2, dp(43)));
        back.setOnClickListener(v -> showLibrary());
        addGap(page, 18);
        ImageView poster = new ImageView(this);
        Bitmap art = launcherImage("battle-draw-cover.jpg");
        if (art != null) poster.setImageBitmap(art);
        poster.setScaleType(ImageView.ScaleType.CENTER_CROP);
        page.addView(poster, new LinearLayout.LayoutParams(-1, dp(215)));
        addGap(page, 17);
        TextView eyebrow = label("THREE PURPLE · NOVO PROJETO", 10, Color.rgb(222, 183, 109), true);
        eyebrow.setTypeface(Typeface.MONOSPACE, Typeface.BOLD);
        page.addView(eyebrow);
        TextView title = label("Battle draw: ww2", 27, Color.rgb(246, 212, 139), true);
        title.setTypeface(Typeface.MONOSPACE, Typeface.BOLD);
        page.addView(title);
        TextView soon = label("EM BREVE · COMING SOON", 12, Color.rgb(255, 199, 112), true);
        soon.setTypeface(Typeface.MONOSPACE, Typeface.BOLD);
        page.addView(soon);
        addGap(page, 14);
        TextView description = label("Uma aventura 2D lateral na Berlim da Segunda Guerra, num mundo cartoon. Escapa da casa, atravessa o beco e foge pelos telhados enquanto os guardas te perseguem. Pula entre prédios e luta com socos, dash e uppercut.", 14, Color.rgb(196, 204, 200), false);
        description.setLineSpacing(dp(4), 1f);
        page.addView(description);
        addGap(page, 12);
        TextView note = label("Em desenvolvimento. Os sprites finais vão ser desenhados por Misael e integrados depois.", 12, Color.rgb(145, 156, 159), false);
        note.setLineSpacing(dp(3), 1f);
        page.addView(note);
        libraryHost.addView(scroll, new FrameLayout.LayoutParams(-1, -1));
    }

    private void launchFortress() {
        if (appRoot == null || webView == null) return;
        gameActive = true;
        battleDetailShowing = false;
        libraryHost.setVisibility(View.GONE);
        webView.setVisibility(View.VISIBLE);
        if (gameLoaded) {
            if (loadingView != null) loadingView.setVisibility(View.GONE);
            webView.onResume();
            return;
        }
        if (loadingView != null) loadingView.setVisibility(View.VISIBLE);
        webView.loadUrl(LOCAL_URL);
        gameLoaded = true;
    }

    private void showLibrary() {
        gameActive = false;
        battleDetailShowing = false;
        if (webView != null) { webView.onPause(); webView.setVisibility(View.GONE); }
        if (loadingView != null) loadingView.setVisibility(View.GONE);
        if (libraryHost != null) {
            libraryHost.removeAllViews();
            libraryHost.addView(buildLibraryView(), new FrameLayout.LayoutParams(-1, -1));
            libraryHost.setVisibility(View.VISIBLE);
        }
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
        if (!gameActive) {
            if (battleDetailShowing) showLibrary(); else super.onBackPressed();
            return;
        }
        showLibrary();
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
                "Todo dia 30 de novembro: evento Sandbox com armas e paredes livres.",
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
            try { return BitmapFactory.decodeStream(getAssets().open("launcher/threepurple-logo.png")); }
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
            paint.setColor(Color.rgb(220,202,150));canvas.drawText(onlineVersion?"Conteúdo mais recente carregado":"Campanha solo · Sandbox anual 30/11",center,h*.43f+22,paint);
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
