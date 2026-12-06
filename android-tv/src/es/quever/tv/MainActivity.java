package es.quever.tv;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.graphics.Color;
import android.net.Uri;
import android.os.Bundle;
import android.text.InputType;
import android.view.KeyEvent;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowManager;
import android.webkit.CookieManager;
import android.webkit.HttpAuthHandler;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Button;
import android.widget.EditText;
import android.widget.LinearLayout;
import android.widget.TextView;
import android.widget.Toast;
import java.net.URI;
import java.util.Locale;

public class MainActivity extends Activity {
    private static final String PLEX="com.plexapp.android";
    private WebView web;
    private String origin="";
    private boolean dialogOpen=false;
    private boolean failed=false;

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        getWindow().getDecorView().setSystemUiVisibility(5894);
        origin=getPreferences(MODE_PRIVATE).getString("server","");
        if (normalize(origin)==null) settings(false); else open(origin);
    }

    private int dp(int n){return Math.round(n*getResources().getDisplayMetrics().density);}
    private static String normalize(String value){
        try {
            String input=value.trim();
            if(!input.contains("://"))input="https://"+input;
            URI u=new URI(input);
            String scheme=u.getScheme().toLowerCase(Locale.ROOT);
            if(!("http".equals(scheme)||"https".equals(scheme))||u.getHost()==null||
                u.getRawUserInfo()!=null||u.getRawQuery()!=null||u.getRawFragment()!=null||
                (u.getRawPath()!=null&&!u.getRawPath().isEmpty()&&!"/".equals(u.getRawPath()))||
                u.getPort()>65535||u.getPort()==0)return null;
            return scheme+"://"+u.getRawAuthority();
        }catch(Exception e){return null;}
    }
    private boolean sameOrigin(Uri uri){
        return origin.equalsIgnoreCase(normalize(uri.getScheme()+"://"+uri.getEncodedAuthority()));
    }
    private LinearLayout panel(){
        LinearLayout l=new LinearLayout(this);
        l.setOrientation(LinearLayout.VERTICAL);
        l.setPadding(dp(24),dp(10),dp(24),dp(16));
        return l;
    }
    private EditText field(String hint,int type){
        EditText e=new EditText(this);
        e.setSingleLine(true);e.setHint(hint);e.setInputType(type);e.setTextSize(18);
        return e;
    }
    private void settings(boolean cancelable){
        if(dialogOpen)return;
        dialogOpen=true;
        LinearLayout l=panel();
        TextView text=new TextView(this);
        text.setText("Introduce la dirección de quéver. La TV debe poder acceder a ella.");
        text.setTextSize(18);l.addView(text);
        EditText url=field("http://192.168.1.100:17382",InputType.TYPE_CLASS_TEXT|InputType.TYPE_TEXT_VARIATION_URI);
        url.setText(origin);l.addView(url);
        AlertDialog d=new AlertDialog.Builder(this).setTitle("Configurar quéver").setView(l)
            .setPositiveButton("Conectar",null).setNegativeButton(cancelable?"Cancelar":"Salir",(a,b)->{if(!cancelable)finish();})
            .setCancelable(cancelable).create();
        d.setOnDismissListener(a->{dialogOpen=false;});
        d.setOnShowListener(a->{
            d.getButton(AlertDialog.BUTTON_POSITIVE).setOnClickListener(v->{
                String next=normalize(url.getText().toString());
                if(next==null){url.setError("Introduce una URL HTTP o HTTPS, sin rutas ni credenciales.");return;}
                getPreferences(MODE_PRIVATE).edit().putString("server",next).apply();
                d.dismiss();open(next);
            });
            url.requestFocus();
        });
        d.show();
    }
    private void open(String next){
        if(web!=null){web.stopLoading();((ViewGroup)web.getParent()).removeView(web);web.destroy();}
        origin=next;failed=false;
        web=new WebView(this);
        web.setBackgroundColor(Color.rgb(32,33,36));
        web.setFocusable(true);web.setFocusableInTouchMode(true);
        WebSettings s=web.getSettings();
        s.setJavaScriptEnabled(true);s.setDomStorageEnabled(true);
        s.setAllowFileAccess(false);s.setAllowContentAccess(false);
        s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        s.setSupportMultipleWindows(false);s.setJavaScriptCanOpenWindowsAutomatically(false);
        s.setUserAgentString(s.getUserAgentString()+" QueverTV/1.0");
        s.setUseWideViewPort(true);s.setLoadWithOverviewMode(true);
        CookieManager.getInstance().setAcceptThirdPartyCookies(web,false);
        web.setWebChromeClient(new WebChromeClient());
        web.setWebViewClient(new WebViewClient(){
            @Override public boolean shouldOverrideUrlLoading(WebView w,WebResourceRequest r){
                return route(r.getUrl(),r.isForMainFrame(),r.hasGesture());
            }
            @Override public boolean shouldOverrideUrlLoading(WebView w,String u){
                return route(Uri.parse(u),true,true);
            }
            @Override public void onPageFinished(WebView w,String url){
                if(!failed&&sameOrigin(Uri.parse(url)))w.requestFocus();
            }
            @Override public void onReceivedError(WebView w,WebResourceRequest r,WebResourceError e){
                if(r.isForMainFrame())failure("No se puede conectar con quéver. Comprueba la dirección y la red de la TV.");
            }
            @Override public void onReceivedHttpError(WebView w,WebResourceRequest r,WebResourceResponse e){
                if(r.isForMainFrame()&&e.getStatusCode()>=400&&e.getStatusCode()!=401)failure("El servidor responde con HTTP "+e.getStatusCode()+".");
            }
            @Override public void onReceivedHttpAuthRequest(WebView w,HttpAuthHandler handler,String host,String realm){
                if(!Uri.parse(origin).getHost().equalsIgnoreCase(host)){handler.cancel();return;}
                auth(handler);
            }
        });
        setContentView(web);web.requestFocus();web.loadUrl(origin+"/");
    }
    private boolean route(Uri uri,boolean main,boolean gesture){
        if(!main)return !"http".equals(uri.getScheme())&&!"https".equals(uri.getScheme());
        if(sameOrigin(uri))return false;
        String link=uri.toString();
        if(!gesture)return true;
        if(link.matches("plex://libraries/[A-Za-z0-9_-]+/unmatched/(?:tv/)?%2[Ff]library%2[Ff]metadata%2[Ff][0-9]+")){
            launchPlex(uri);return true;
        }
        if("https".equalsIgnoreCase(uri.getScheme())&&"app.plex.tv".equalsIgnoreCase(uri.getHost())&&
            uri.getUserInfo()==null&&uri.getPort()==-1){
            try{startActivity(new Intent(Intent.ACTION_VIEW,uri).addCategory(Intent.CATEGORY_BROWSABLE));}
            catch(ActivityNotFoundException e){Toast.makeText(this,"No hay navegador disponible en esta TV.",Toast.LENGTH_LONG).show();}
        }
        return true;
    }
    private void launchPlex(Uri uri){
        try{
            Intent i=new Intent(Intent.ACTION_VIEW,uri).setPackage(PLEX);
            startActivity(i);
        }catch(ActivityNotFoundException e){
            Intent home=getPackageManager().getLeanbackLaunchIntentForPackage(PLEX);
            if(home==null)home=getPackageManager().getLaunchIntentForPackage(PLEX);
            if(home==null){
                new AlertDialog.Builder(this).setTitle("Plex no está disponible")
                    .setMessage("Instala Plex desde Google Play en tu TV y vuelve a probar.")
                    .setPositiveButton("Aceptar",null).show();
            }else{
                final Intent fallback=home;
                new AlertDialog.Builder(this).setTitle("Abrir Plex")
                    .setMessage("Esta versión de Plex no admite el enlace directo. Puedes abrir Plex y buscar el título.")
                    .setPositiveButton("Abrir Plex",(a,b)->startActivity(fallback)).setNegativeButton("Cancelar",null).show();
            }
        }
    }
    private void auth(HttpAuthHandler handler){
        if(dialogOpen){handler.cancel();return;}
        dialogOpen=true;
        LinearLayout l=panel();
        EditText user=field("Usuario",InputType.TYPE_CLASS_TEXT);
        EditText pass=field("Contraseña",InputType.TYPE_CLASS_TEXT|InputType.TYPE_TEXT_VARIATION_PASSWORD);
        l.addView(user);l.addView(pass);
        AlertDialog d=new AlertDialog.Builder(this).setTitle("Acceso a quéver").setView(l)
            .setPositiveButton("Entrar",(a,b)->handler.proceed(user.getText().toString(),pass.getText().toString()))
            .setNegativeButton("Cancelar",(a,b)->handler.cancel())
            .setOnCancelListener(a->handler.cancel()).create();
        d.setOnDismissListener(a->dialogOpen=false);
        d.show();
    }
    private void failure(String message){
        if(failed||dialogOpen||isFinishing())return;
        failed=true;dialogOpen=true;
        AlertDialog d=new AlertDialog.Builder(this).setTitle("Sin conexión").setMessage(message)
            .setPositiveButton("Reintentar",(a,b)->{failed=false;web.loadUrl(origin+"/");})
            .setNeutralButton("Cambiar servidor",null).setNegativeButton("Cerrar",null).create();
        d.setOnDismissListener(a->dialogOpen=false);
        d.setOnShowListener(a->d.getButton(AlertDialog.BUTTON_NEUTRAL).setOnClickListener(v->{d.dismiss();settings(true);}));
        d.show();
    }
    private void menu(){
        if(dialogOpen)return;
        dialogOpen=true;
        AlertDialog d=new AlertDialog.Builder(this).setTitle("quéver")
            .setItems(new String[]{"Continuar","Recargar","Cambiar servidor","Salir"},(a,n)->{
                if(n==1&&web!=null){failed=false;web.loadUrl(origin+"/");}
                if(n==2){dialogOpen=false;settings(true);}
                if(n==3)finish();
            }).create();
        d.setOnDismissListener(a->{if(!d.isShowing())dialogOpen=false;});
        // Dismiss before opening the next dialog, avoiding overlapping modal windows.
        d.setOnShowListener(a->d.getListView().setOnItemClickListener((parent,view,pos,id)->{
            d.dismiss();
            if(pos==1&&web!=null){failed=false;web.loadUrl(origin+"/");}
            else if(pos==2)settings(true);
            else if(pos==3)finish();
        }));
        d.show();
    }
    @Override public void onBackPressed(){menu();}
    @Override public boolean onKeyDown(int code,KeyEvent e){
        if(code==KeyEvent.KEYCODE_MENU){menu();return true;}
        return super.onKeyDown(code,e);
    }
    @Override protected void onDestroy(){
        if(web!=null){web.stopLoading();if(web.getParent() instanceof ViewGroup)((ViewGroup)web.getParent()).removeView(web);web.destroy();web=null;}
        super.onDestroy();
    }
}
