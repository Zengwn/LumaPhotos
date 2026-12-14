package studio.luma.photos;

import android.app.*;
import android.content.pm.PackageManager;
import android.provider.MediaStore;
import android.provider.Settings;
import android.database.Cursor;
import android.graphics.*;
import android.media.MediaMetadataRetriever;
import android.widget.VideoView;
import android.widget.MediaController;
import java.util.concurrent.*;
import org.json.*;
import android.content.*;
import android.net.Uri;
import android.os.*;
import android.util.Base64;
import android.view.*;
import android.webkit.*;
import android.widget.FrameLayout;
import java.io.*;
import java.util.*;

public final class AlbumActivity extends Activity {
    private static final String ORIGIN="https://album.local.invalid/";

    private static final int PERMISSIONS=742;
    private final ExecutorService worker=Executors.newSingleThreadExecutor();
    private final Semaphore codecs=new Semaphore(2,true);
    private WebView web;
    private final List<JSONObject> rows=new ArrayList<>();
    private volatile Map<String,Uri> sources=Collections.emptyMap();
    private boolean paused;
    private int awaiting=-1;
    private int askingLocation=-1;
    private final Map<String,JSONObject> locations=new HashMap<>();
    private boolean mayReadLocation(){
        return Build.VERSION.SDK_INT<29 || granted("ACCESS_MEDIA_LOCATION");
    }
    private void requestLocation(int n){
        if(mayReadLocation()){reply(n,true);return;}
        if(askingLocation!=-1){reply(n,false);return;}
        askingLocation=n;
        requestPermissions(new String[]{"android.permission.ACCESS_MEDIA_LOCATION"},743);
    }
    private JSONObject position(String id){
        Uri uri=sources.get(id);
        if(uri==null || !mayReadLocation() || access().equals("denied"))return null;
        if(locations.containsKey(id))return locations.get(id);
        JSONObject point=null;
        if(Build.VERSION.SDK_INT>=29)uri=MediaStore.setRequireOriginal(uri);
        try{
            if(id.startsWith("v")){
                MediaMetadataRetriever r=new MediaMetadataRetriever();
                try{
                    r.setDataSource(this,uri);
                    String tag=r.extractMetadata(MediaMetadataRetriever.METADATA_KEY_LOCATION);
                    if(tag!=null){
                        java.util.regex.Matcher m=java.util.regex.Pattern.compile("^([+-][0-9.]+)([+-][0-9.]+)").matcher(tag);
                        if(m.find())point=new JSONObject().put("lat",Double.parseDouble(m.group(1))).put("lon",Double.parseDouble(m.group(2)));
                    }
                }finally{r.release();}
            }else{
                try(InputStream in=getContentResolver().openInputStream(uri)){
                    float[] coords=new float[2];
                    if(in!=null && new android.media.ExifInterface(in).getLatLong(coords))
                        point=new JSONObject().put("lat",coords[0]).put("lon",coords[1]);
                }
            }
            locations.put(id,point);
        }catch(Exception ignored){}
        return point;
    }
    private Dialog movie;
    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        FrameLayout host=new FrameLayout(this);
        host.setBackgroundColor(0xffffffff);
        web=new WebView(this);
        host.addView(web,new FrameLayout.LayoutParams(-1,-1));
        if (Build.VERSION.SDK_INT>=30) {
            getWindow().setDecorFitsSystemWindows(false);
            host.setOnApplyWindowInsetsListener((v,insets)->{
                android.graphics.Insets i=insets.getInsets(WindowInsets.Type.systemBars()|WindowInsets.Type.displayCutout()|WindowInsets.Type.ime());
                v.setPadding(i.left,i.top,i.right,i.bottom);
                return WindowInsets.CONSUMED;
            });
        }
        setContentView(host);
        WebSettings settings=web.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setCacheMode(WebSettings.LOAD_NO_CACHE);
        settings.setAllowContentAccess(false);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        settings.setSupportMultipleWindows(false);
        settings.setMediaPlaybackRequiresUserGesture(false);
        web.setWebViewClient(new WebViewClient(){
            @Override public boolean shouldOverrideUrlLoading(WebView view,WebResourceRequest r){return true;}
            @Override public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest r) {
                String url=r.getUrl().toString();
                if (url.startsWith(ORIGIN)) {
                    String name=url.substring(ORIGIN.length());
                    if (name.startsWith("preview/")||name.startsWith("full/"))return image(name);
                    if(name.matches("[A-Za-z0-9._/-]+") && !name.contains("..") && !name.startsWith("/")){
                        String type=name.endsWith(".js")?"application/javascript":name.endsWith(".css")?"text/css":name.endsWith(".svg")?"image/svg+xml":name.endsWith(".html")?"text/html":name.endsWith(".png")?"image/png":"application/octet-stream";
                        try {return new WebResourceResponse(type,"UTF-8",getAssets().open(name));}
                        catch(IOException ignored) {}
                    }
                }
                return new WebResourceResponse("text/plain","UTF-8",404,"Missing",Collections.emptyMap(),new ByteArrayInputStream(new byte[0]));
            }
        });
        web.addJavascriptInterface(new Library(),"LocalAlbum");
        web.loadUrl(ORIGIN+"index.html");
        if(Build.VERSION.SDK_INT>=33)
            getOnBackInvokedDispatcher().registerOnBackInvokedCallback(0,this::navigateBack);
    }
    private void navigateBack(){
        web.evaluateJavascript("typeof mobileBack==='function' && mobileBack()",v->{if(!"true".equals(v))finish();});
    }
    @Override public void onBackPressed(){navigateBack();}
    private boolean granted(String p){return checkSelfPermission("android.permission."+p)==PackageManager.PERMISSION_GRANTED;}
    private String access(){
        if(Build.VERSION.SDK_INT<33)return granted("READ_EXTERNAL_STORAGE")?"full":"denied";
        boolean photos=granted("READ_MEDIA_IMAGES"),videos=granted("READ_MEDIA_VIDEO");
        if(photos && videos)return "full";
        if(photos||videos||(Build.VERSION.SDK_INT>=34&&granted("READ_MEDIA_VISUAL_USER_SELECTED")))return "limited";
        return "denied";
    }
    private void ask(int ticket){
        if(awaiting!=-1){reply(ticket,"busy");return;}
        awaiting=ticket;
        String[] keys=Build.VERSION.SDK_INT>=34?new String[]{"READ_MEDIA_IMAGES","READ_MEDIA_VIDEO","READ_MEDIA_VISUAL_USER_SELECTED"}:
              Build.VERSION.SDK_INT>=33?new String[]{"READ_MEDIA_IMAGES","READ_MEDIA_VIDEO"}:new String[]{"READ_EXTERNAL_STORAGE"};
        for(int i=0;i<keys.length;i++)keys[i]="android.permission."+keys[i];
        requestPermissions(keys,PERMISSIONS);
    }
    @Override public void onRequestPermissionsResult(int code,String[] keys,int[] result){
        super.onRequestPermissionsResult(code,keys,result);
        if(code==743){int ticket=askingLocation;askingLocation=-1;reply(ticket,mayReadLocation());return;}
        if(code==PERMISSIONS){int ticket=awaiting;awaiting=-1;reply(ticket,access());}
    }
    private void reply(int ticket,Object value){
        final String json=value instanceof String?JSONObject.quote((String)value):String.valueOf(value);
        runOnUiThread(()->{
            if(!isDestroyed())web.evaluateJavascript("window.albumReply?.("+ticket+","+json+")",null);
        });
    }
    public final class Library {
        @JavascriptInterface public void call(int ticket,String op,String arg){
            if("locationAccess".equals(op)){runOnUiThread(()->requestLocation(ticket));return;}
            if ("authorize".equals(op)){runOnUiThread(()->ask(ticket));return;}
            if ("settings".equals(op)){
                runOnUiThread(()->{try{startActivity(new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS,
                            Uri.fromParts("package",getPackageName(),null)));}catch(Exception ignored){}
                    reply(ticket,true);});return;
            }
            if ("play".equals(op)){runOnUiThread(()->play(ticket,arg));return;}
            worker.execute(()->{
                try {
                    if("positions".equals(op)){
                        JSONArray ids=new JSONArray(arg);
                        JSONObject result=new JSONObject();
                        for(int i=0;i<Math.min(12,ids.length());i++){
                            String key=ids.getString(i);
                            JSONObject point=position(key);
                            if(point!=null)result.put(key,point);
                        }
                        reply(ticket,result);return;
                    }
                    if("scan".equals(op)){reply(ticket,scan());return;}
                    if("page".equals(op)){
                        int offset=Math.max(0,Integer.parseInt(arg));
                        JSONArray page=new JSONArray();
                        for(int i=offset;i<rows.size()&&i<offset+300;i++)page.put(rows.get(i));
                        reply(ticket,page);return;
                    }
                }catch(Exception e){sources=Collections.emptyMap();rows.clear();}
                reply(ticket,false);
            });
        }
    }
    private JSONObject scan() throws Exception {
        String state=access();
        rows.clear();
        Map<String,Uri> next=new HashMap<>();
        if(!state.equals("denied")){
            for(boolean video:new boolean[]{false,true}){
                if(Build.VERSION.SDK_INT>=33&&!granted(video?"READ_MEDIA_VIDEO":"READ_MEDIA_IMAGES")&&
                        !(Build.VERSION.SDK_INT>=34&&granted("READ_MEDIA_VISUAL_USER_SELECTED")))continue;
                try{queryMedia(video,next);}catch(SecurityException e){state="limited";}
            }
        }
        if(!mayReadLocation())locations.clear();
        locations.keySet().retainAll(next.keySet());
        sources=next;
        return new JSONObject().put("access",state).put("total",rows.size()).put("canLocate",mayReadLocation());
    }
    private void queryMedia(boolean video,Map<String,Uri> next)throws Exception{
        Uri collection=video?MediaStore.Video.Media.EXTERNAL_CONTENT_URI:MediaStore.Images.Media.EXTERNAL_CONTENT_URI;
        String[] fields={"_id","_display_name","datetaken","date_modified","date_added","_size","width","height","bucket_display_name",video?"duration":"orientation"};
        if(Build.VERSION.SDK_INT>=29){fields=Arrays.copyOf(fields,11);fields[10]=MediaStore.MediaColumns.RELATIVE_PATH;}
        String where="_size>0"+(Build.VERSION.SDK_INT>=29?" AND is_pending=0":"")+(Build.VERSION.SDK_INT>=30?" AND is_trashed=0":"");
        try(Cursor c=getContentResolver().query(collection,fields,where,null,"date_added DESC")){
            if(c==null)throw new IOException("MediaStore unavailable");
            while(c.moveToNext()){
                long id=c.getLong(0);
                String key=(video?"v":"p")+id+"_"+c.getLong(4);
                String name=c.getString(1),album=c.getString(8);
                JSONObject obj=new JSONObject().put("id",key).put("video",video)
                    .put("name",name==null?key:name).put("taken",c.getLong(2))
                    .put("modified",1000L*c.getLong(3)).put("added",1000L*c.getLong(4))
                    .put("size",c.getLong(5)).put("w",c.getInt(6)).put("h",c.getInt(7))
                    .put("folder",album==null?"本机相册":album)
                    .put("seconds",video?c.getLong(9)/1000:0);
                if(Build.VERSION.SDK_INT>=29)obj.put("path",c.getString(10));
                if(mayReadLocation() && locations.get(key)!=null){
                    obj.put("lat",locations.get(key).getDouble("lat")).put("lon",locations.get(key).getDouble("lon"));
                }
                next.put(key,ContentUris.withAppendedId(collection,id));rows.add(obj);
            }
        }
    }
    private WebResourceResponse image(String path){
        boolean large=path.startsWith("full/");
        String key=path.substring(path.indexOf('/')+1);
        Uri src=sources.get(key);
        Bitmap bitmap=null;
        if(src!=null){ codecs.acquireUninterruptibly();
            try{
                int limit=large?3072:480;
                if(key.startsWith("v")){
                    MediaMetadataRetriever r=new MediaMetadataRetriever();
                    try{
                        r.setDataSource(this,src);
                        int w=Integer.parseInt(r.extractMetadata(MediaMetadataRetriever.METADATA_KEY_VIDEO_WIDTH));
                        int h=Integer.parseInt(r.extractMetadata(MediaMetadataRetriever.METADATA_KEY_VIDEO_HEIGHT));
                        double scale=Math.min(1.0,(double)limit/Math.max(w,h));
                        bitmap=r.getScaledFrameAtTime(-1,MediaMetadataRetriever.OPTION_CLOSEST_SYNC,Math.max(1,(int)(w*scale)),Math.max(1,(int)(h*scale)));
                    } finally {r.release();}
                } else {
                    bitmap=ImageDecoder.decodeBitmap(ImageDecoder.createSource(getContentResolver(),src),(decoder,info,source)->{
                        int w=info.getSize().getWidth(),h=info.getSize().getHeight();
                        if(Math.max(w,h)>limit){
                            double scale=(double)limit/Math.max(w,h);
                            decoder.setTargetSize(Math.max(1,(int)(w*scale)),Math.max(1,(int)(h*scale)));
                        }
                        decoder.setAllocator(ImageDecoder.ALLOCATOR_SOFTWARE);
                    });
                }
                if(bitmap!=null){
                    ByteArrayOutputStream out=new ByteArrayOutputStream();
                    if(bitmap.compress(Bitmap.CompressFormat.JPEG,large?94:83,out))
                        return new WebResourceResponse("image/jpeg",null,200,"OK",Collections.singletonMap("Cache-Control","no-store"),new ByteArrayInputStream(out.toByteArray()));
                }
            }catch(Exception ignored){}finally{
                if(bitmap!=null)bitmap.recycle();
                codecs.release();
            }
        }
        return new WebResourceResponse("text/plain","UTF-8",404,"Unavailable",Collections.singletonMap("Cache-Control","no-store"),new ByteArrayInputStream(new byte[0]));
    }
    private void play(int ticket,String key){
        Uri src=sources.get(key);
        if(src==null||!key.startsWith("v")){reply(ticket,false);return;}
        Dialog dialog=new Dialog(this,android.R.style.Theme_Material_NoActionBar_Fullscreen);
        VideoView video=new VideoView(this);
        FrameLayout host=new FrameLayout(this);
        host.setBackgroundColor(Color.BLACK);
        host.addView(video,new FrameLayout.LayoutParams(-1,-1,Gravity.CENTER));
        android.widget.Button done=new android.widget.Button(this);done.setText("关闭");
        FrameLayout.LayoutParams bar=new FrameLayout.LayoutParams(-2,-2,Gravity.TOP|Gravity.END);
        bar.topMargin=(int)(getResources().getDisplayMetrics().density*36);
        host.addView(done,bar);done.setOnClickListener(v->dialog.dismiss());
        dialog.setContentView(host);
        dialog.setOnDismissListener(d->{video.stopPlayback();movie=null;});
        movie=dialog;dialog.show();
        video.setMediaController(new MediaController(this));
        video.setVideoURI(src);video.start();reply(ticket,true);
    }
    @Override protected void onPause(){paused=true;super.onPause();}
    @Override protected void onResume(){
        super.onResume();
        if(paused&&awaiting==-1&&web!=null)web.evaluateJavascript("window.libraryForeground?.()",null);
        paused=false;
    }
    @Override protected void onDestroy(){
        worker.shutdownNow();sources=Collections.emptyMap();
        if(movie!=null)movie.dismiss();
        web.removeJavascriptInterface("LocalAlbum");
        ((ViewGroup)web.getParent()).removeView(web);web.destroy();super.onDestroy();
    }
}
