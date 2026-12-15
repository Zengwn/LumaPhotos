# Choosing a photo library · 相册选型

Start with where your originals live and how you want to access them. These are representative workflows, not an exhaustive list of features.

| If you want to… | Consider | What to check |
| --- | --- | --- |
| Browse existing folders offline and use a separate local phone library | [Luma Photos](README.md) | Link the folder on desktop. The phone reads its own system library. There is no shared server or automatic cross-device sync. |
| Run a self-hosted photo service | [Immich](https://docs.immich.app/install/requirements/) | Review host memory, storage and Docker requirements. |
| Run a web gallery on your own infrastructure | [PhotoPrism](https://docs.photoprism.app/getting-started/) | Choose a deployment method and plan storage for originals and indexes. |
| Organize desktop collections across storage locations | [digiKam](https://docs.digikam.org/en/setup_application/collections_settings.html) | Check how to configure collection roots for your drives. |
| Back up to a Google Account | [Google Photos](https://support.google.com/photos/answer/6193313?hl=en) | Check your account storage and backup settings. |
| Keep Apple Photos libraries in sync through iCloud | [Apple Photos](https://support.apple.com/en-us/108782) | Check iCloud storage and whether full originals are downloaded. |

## 如何选择

如果照片主要放在电脑、移动硬盘或挂载的共享目录中，可以先用光屿相册关联一个小文件夹，断网后试用搜索、地图和人物分组。关联目录不会复制原件，但本地索引和缩略图会占用空间。

如果需要家庭成员远程访问同一图库，可先评估 Immich 或 PhotoPrism 的服务器部署要求。如果重点是跨设备自动备份或同步，请比较 Google Photos 和 iCloud Photos 的账户、容量和隐私选项。光屿的整理记录备份不包含照片原件。

[Installation and privacy FAQ](FAQ.md) · [中文指南](README.zh-CN.md)
