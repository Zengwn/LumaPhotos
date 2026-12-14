#if __has_include(<UIKit/UIKit.h>)
#import <UIKit/UIKit.h>
#import <WebKit/WebKit.h>
#import <Photos/Photos.h>
#import <PhotosUI/PhotosUI.h>
#import <AVKit/AVKit.h>
#import <AVFoundation/AVFoundation.h>
#import <CoreLocation/CoreLocation.h>
#else
#import "ABI.h"
#endif

typedef void (^Reply)(id,NSString *);
@interface AlbumController : UIViewController <WKScriptMessageHandlerWithReply, WKNavigationDelegate>
@property(nonatomic,strong) WKWebView *web;
@property(nonatomic,strong) NSURL *home;
@property(nonatomic,strong) PHFetchResult *assets;
@property(nonatomic,strong) NSDictionary *folders;
@property(nonatomic,strong) NSMutableDictionary *lookup;
@end
@implementation AlbumController
- (void)viewDidLoad {
    [super viewDidLoad];
    self.view.backgroundColor = [UIColor systemBackgroundColor];
    WKWebViewConfiguration *cfg = [WKWebViewConfiguration new];
    cfg.allowsInlineMediaPlayback = YES;
    cfg.mediaTypesRequiringUserActionForPlayback = 0;
    [cfg.userContentController addScriptMessageHandlerWithReply:self contentWorld:[WKContentWorld pageWorld] name:@"library"];
    self.web = [[WKWebView alloc] initWithFrame:self.view.bounds configuration:cfg];
    self.web.navigationDelegate=self;
    self.web.scrollView.contentInsetAdjustmentBehavior=UIScrollViewContentInsetAdjustmentNever;
    self.web.scrollView.bounces=NO;
    [self.view addSubview:self.web];
    NSURL *directory = [[[NSBundle mainBundle] resourceURL] URLByAppendingPathComponent:@"Shared" isDirectory:YES];
    self.home = [directory URLByAppendingPathComponent:@"index.html"];
    [self.web loadFileURL:self.home allowingReadAccessToURL:directory];
}
- (void)viewDidLayoutSubviews {
    [super viewDidLayoutSubviews];
    self.web.frame = self.view.safeAreaLayoutGuide.layoutFrame;
}
- (void)webView:(WKWebView *)view decidePolicyForNavigationAction:(WKNavigationAction *)action decisionHandler:(void (^)(WKNavigationActionPolicy))decision {
    NSURL *url = action.request.URL;
    decision(url.isFileURL && [url.path isEqualToString:self.home.path] ? WKNavigationActionPolicyAllow : WKNavigationActionPolicyCancel);
}
- (void)webViewWebContentProcessDidTerminate:(WKWebView *)view {
    [view reload];
}
- (void)scan:(Reply)reply {
    PHAuthorizationStatus state=[PHPhotoLibrary authorizationStatusForAccessLevel:PHAccessLevelReadWrite];
    self.lookup=[NSMutableDictionary dictionary];
    if (state!=PHAuthorizationStatusAuthorized && state!=PHAuthorizationStatusLimited) {
        self.assets=nil;
        self.folders=nil;
        reply(@{@"access":@"denied",@"total":@0},nil);
        return;
    }
    dispatch_async(dispatch_get_global_queue(0,0),^{
        PHFetchOptions *options=[PHFetchOptions new];
        options.predicate=[NSPredicate predicateWithFormat:@"mediaType == 1 OR mediaType == 2"];
        PHFetchResult *assets=[PHAsset fetchAssetsWithOptions:options];
        NSMutableDictionary *byID=[NSMutableDictionary dictionary];
        PHFetchResult *albums=[PHAssetCollection fetchAssetCollectionsWithType:PHAssetCollectionTypeAlbum subtype:PHAssetCollectionSubtypeAny options:nil];
        for (NSUInteger i=0;i<albums.count;i++) {
            @autoreleasepool {
                PHAssetCollection *collection=[albums objectAtIndex:i];
                NSString *name=collection.localizedTitle;
                if (!name.length)continue;
                PHFetchResult *members=[PHAsset fetchAssetsInAssetCollection:collection options:options];
                for (NSUInteger j=0;j<members.count;j++) {
                    PHAsset *member=[members objectAtIndex:j];
                    NSMutableArray *list=byID[member.localIdentifier];
                    if (!list){list=[NSMutableArray array];byID[member.localIdentifier]=list;}
                    if (![list containsObject:name])[list addObject:name];
                }
            }
        }
        dispatch_async(dispatch_get_main_queue(),^{
            self.assets=assets;
            self.folders=byID;
            reply(@{@"access":state==PHAuthorizationStatusLimited?@"limited":@"full",@"total":@(assets.count)},nil);
        });
    });
}
- (void)page:(NSUInteger)start reply:(Reply)reply {
    PHFetchResult *assets=self.assets;
    NSDictionary *albums=self.folders;
    dispatch_async(dispatch_get_global_queue(0,0),^{
        NSMutableArray *rows=[NSMutableArray array];
        NSMutableDictionary *keys=[NSMutableDictionary dictionary];
        for(NSUInteger i=start;i<assets.count && i<start+300;i++){
            @autoreleasepool{
                PHAsset *item=[assets objectAtIndex:i];
                BOOL video=item.mediaType==PHAssetMediaTypeVideo;
                NSString *key=item.localIdentifier;
                PHAssetResource *resource=[[PHAssetResource assetResourcesForAsset:item] firstObject];
                NSString *name=resource.originalFilename;
                NSArray *groups=albums[key];
                if(!groups.count)groups=@[video?@"本机视频":@"本机照片"];
                double modified=item.modificationDate.timeIntervalSince1970*1000.0;
                double created=item.creationDate.timeIntervalSince1970*1000.0;
                NSMutableDictionary *row=[@{@"id":key,@"name":name.length?name:(video?@"视频":@"照片"),
                    @"video":@(video),@"w":@(item.pixelWidth),@"h":@(item.pixelHeight),
                    @"seconds":@(item.duration),@"folders":groups,@"favorite":@(item.isFavorite),
                    @"modified":@(modified),@"taken":@(created),@"added":@(created>0?created:modified)} mutableCopy];
                if(item.location){
                    CLLocationCoordinate2D c=item.location.coordinate;
                    row[@"lat"]=@(c.latitude);row[@"lon"]=@(c.longitude);
                }
                keys[key]=@(i);
                [rows addObject:row];
            }
        }
        dispatch_async(dispatch_get_main_queue(),^{
            if(assets==self.assets)[self.lookup addEntriesFromDictionary:keys];
            reply(rows,nil);
        });
    });
}
- (void)image:(PHAsset *)asset large:(BOOL)large reply:(Reply)reply {
    PHImageRequestOptions *options=[PHImageRequestOptions new];
    options.networkAccessAllowed=NO;
    options.deliveryMode=PHImageRequestOptionsDeliveryModeHighQualityFormat;
    options.resizeMode=PHImageRequestOptionsResizeModeFast;
    double width=large?3072:480;
    [[PHImageManager defaultManager] requestImageForAsset:asset targetSize:CGSizeMake(width,width)
        contentMode:PHImageContentModeAspectFit options:options resultHandler:^(UIImage *image, NSDictionary *info){
        if(!image){dispatch_async(dispatch_get_main_queue(),^{reply(@NO,nil);});return;}
        dispatch_async(dispatch_get_global_queue(0,0),^{
            @autoreleasepool {
                NSString *data=[UIImageJPEGRepresentation(image,large?0.94:0.82) base64EncodedStringWithOptions:0];
                dispatch_async(dispatch_get_main_queue(),^{reply(data,nil);});
            }
        });
    }];
}
- (void)play:(PHAsset *)asset reply:(Reply)reply {
    PHVideoRequestOptions *options=[PHVideoRequestOptions new];
    options.networkAccessAllowed=NO;
    [[PHImageManager defaultManager] requestPlayerItemForVideo:asset options:options resultHandler:^(AVPlayerItem *item, NSDictionary *info){
        dispatch_async(dispatch_get_main_queue(),^{
            if(!item || self.presentedViewController){reply(@NO,nil);return;}
            AVPlayerViewController *player=[AVPlayerViewController new];
            player.player=[AVPlayer playerWithPlayerItem:item];
            [self presentViewController:player animated:YES completion:^{[player.player play];}];
            reply(@YES,nil);
        });
    }];
}
- (void)userContentController:(WKUserContentController *)controller didReceiveScriptMessage:(WKScriptMessage *)message replyHandler:(Reply)reply {
    if(!message.frameInfo.isMainFrame||![message.body isKindOfClass:[NSDictionary class]]){reply(@NO,nil);return;}
    NSDictionary *body=message.body;
    NSString *op=body[@"op"],*key=body[@"id"];
    if(![op isKindOfClass:[NSString class]]||![key isKindOfClass:[NSString class]]){reply(@NO,nil);return;}
    if([op isEqualToString:@"authorize"]){
        PHAuthorizationStatus status=[PHPhotoLibrary authorizationStatusForAccessLevel:PHAccessLevelReadWrite];
        if(status==PHAuthorizationStatusLimited){
            [[PHPhotoLibrary sharedPhotoLibrary] presentLimitedLibraryPickerFromViewController:self completionHandler:^(NSArray *ids){
                dispatch_async(dispatch_get_main_queue(),^{reply(@YES,nil);});
            }];
        }else{
            [PHPhotoLibrary requestAuthorizationForAccessLevel:PHAccessLevelReadWrite handler:^(PHAuthorizationStatus result){
                dispatch_async(dispatch_get_main_queue(),^{reply(@(result),nil);});
            }];
        }
        return;
    }
    if([op isEqualToString:@"settings"]){
        [[UIApplication sharedApplication] openURL:[NSURL URLWithString:UIApplicationOpenSettingsURLString] options:[NSMutableDictionary dictionary] completionHandler:nil];
        reply(@YES,nil);return;
    }
    if([op isEqualToString:@"scan"]){[self scan:reply];return;}
    if([op isEqualToString:@"page"]){[self page:(NSUInteger)key.integerValue reply:reply];return;}
    NSNumber *pos=self.lookup[key];
    if(!pos||pos.unsignedIntegerValue>=self.assets.count){reply(@NO,nil);return;}
    PHAsset *asset=[self.assets objectAtIndex:pos.unsignedIntegerValue];
    if(![asset.localIdentifier isEqualToString:key]){reply(@NO,nil);return;}
    if([op isEqualToString:@"play"]&&asset.mediaType==PHAssetMediaTypeVideo){[self play:asset reply:reply];return;}
    if([op isEqualToString:@"full"]||[op isEqualToString:@"preview"]){[self image:asset large:[op isEqualToString:@"full"] reply:reply];return;}
    reply(@NO,nil);
}
@end
@interface AlbumScene : NSObject <UIWindowSceneDelegate>
@property(nonatomic,strong) UIWindow *window;
@end
@implementation AlbumScene
- (void)scene:(UIScene *)scene willConnectToSession:(UISceneSession *)session options:(UISceneConnectionOptions *)options {
    self.window=[[UIWindow alloc] initWithWindowScene:(UIWindowScene *)scene];
    self.window.rootViewController=[AlbumController new];
    [self.window makeKeyAndVisible];
}
- (void)sceneDidBecomeActive:(UIScene *)scene {
    AlbumController *controller=(AlbumController *)self.window.rootViewController;
    [controller.web evaluateJavaScript:@"window.libraryForeground?.()" completionHandler:nil];
}
@end
@interface AlbumDelegate : NSObject <UIApplicationDelegate>
@end
@implementation AlbumDelegate
@end
int main(int argc,char **argv) {
    @autoreleasepool {return UIApplicationMain(argc,argv,nil,@"AlbumDelegate");}
}
