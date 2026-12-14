+++
title = "在明網之外衝浪"
date = 2026-12-14

[extra]
subtitle = "使用 Tor、i2p、YGG 等網絡並嘗試託管的體驗"
draft = true
+++

幾年前，總覺得已經是很多年前，「**暗網**」這個詞彙在簡體中文互聯網成為了熱詞，作為美麗牆內世界的反面，於是人心惶惶，避之不及。彼時作為全國最無人權的羣體一員，也沒有探索。統計學上看，大概接觸非法組織確實更易置身險境，只是但凡多瞭解一分，就會發現暗網作為玩具也有趣。

實際上，這幾天玩的最初理由很日子人：試圖尋找更多繞開網絡封鎖的方式。在網友指路下，我第一次知道，Tor 除了作為訪問暗網的方式，也可以隱藏想前往的**明網**（Clearnet，暗網語境下對無需暗網條件即可訪問的互聯網的稱呼）目的地，從而避免被識別並阻止。可惜由此開始探索到的包括 [Tor](#Tor)、[i2p](#i2p)、[Yggdrasil](#Yggdrasil) 在內的多種網絡，最終方便這一用途的也只有 Tor。

> TLDR; 如果想直接瀏覽暗網類型並查找説明書，參見：Let's Decentralize 的 *[Setting up your own darknet site](https://letsdecentralize.org/setup.html)*；本文關注個人配置的記錄和體驗，其中技術部分很大一部分來源於 *[Navigating the Dark Web: A Comprehensive Guide to Darknets, Tools, and Intelligence](https://navigating-the-darkweb.readthedocs.io/en/latest/index.html)*，作者雖然是安全出身，講解卻很簡單，也提供了很多有趣的探索結果。

## Tor

![Tor Logo](/images/darkweb/Tor-logo-2011-flat.svg)

### 連接方式

**[Tor](https://www.torproject.org/)** 是最流行的一個暗網網絡，在大眾（知道這點或許也不大眾了）眼中，幾乎是暗網的代名詞。全平台使用對於 Tor 也是最簡單的，The Tor Project 提供[桌面](https://download.torproject.org/tor-browser-for-desktop/)和[安卓](https://download.torproject.org/tor-browser-for-android/)平台的 **Tor Browser** 下載，打開即可在瀏覽器內連接 Tor 網絡；並為安卓提供了 [Tor VPN](https://download.torproject.org/tor-vpn-for-android/)，可在其他地方使用 Tor 網絡。對於 iOS 用户，可以使用社區開發的 **[Onion Browser](https://onionbrowser.com/)** 和 **[Orbot](https://orbot.app/)**，都直接可在 App Store 安裝。後者可全局連接 Tor 網絡，也有安卓版本。

如果桌面用户想全局連接怎麼辦呢？他們也提供了 **[Little-t tor](https://download.torproject.org/tor/)**。不過它的連接智能程度不太高。也有社區的 GUI 應用 **[OnionHop](https://github.com/center2055/OnionHop)**。這個社區應用並未像 Onion Browser 和 Orbot 一樣出現在 [Tor Project](https://download.torproject.org/compare-apps/) 的網站上，連接起來似乎也不如上述兩個應用順暢，或許這就是它們出現在這裏的原因吧。在我的環境中，Orbot 在安卓的連接速度比 beta 階段的Tor VPN 更快。

### 原理

之所以説到智能程度，這涉及到 Tor 的原理。正如 logo 顯示的那樣，Tor 基於**洋葱路由**（onion routing）。你的機器會生成至少三個密鑰，把它們分別發送給需要經過的各個節點（relay），並將信息包成三層。每個節點智能用自己得到的密鑰解開自己的一層，但還剩下其餘的層，就像洋葱一樣，只有最後一層的節點（Exit）才知道你要去哪，但因為經過了這麼多週轉，他也不知道你來自哪裏——只有第一層的節點（Guard）知道。

![Tor Circuit Diagram，CC BY-SA 4.0](/images/darkweb/Tor_Circuit_Diagram.svg)

既然如此，只要把入口節點幹掉，無法訪問 Tor 網絡了。因此，在一些地區，Tor 提供了別的方式幫你找到入口節點。在各種 Tor 軟件的設置裏，也能看見這些方式：

- **WebTunnel**：通過偽裝成常規 HTTP 流量連接到入口，可以通過郵件等方式獲取列表；
- **snowflake**：借用 WebRTC，通過附近的可連接 Tor 網絡的用户連接，在 Orbot 裏你也能選擇開啓成為一個雪花（snowflake）；
- **meek**：使用一些大廠 CDN 偽裝 SNI（目的地），速度最慢，但也許是最後能用的那個；
- **obfs4**：正如名字所示，進行流量混淆，但在大陸地區基本無效。

所謂的智能，就是自動嘗試這些方式連接。奇怪的是，在各個平台上嘗試，總是在移動設備使用 Orbot 最快，不知道是巧合還是有原理所在。

### 衝浪

儘管連接速度還可以，但訪問 .onion 結尾的暗網並不是很快。此外，最大的 Tor 網絡搜索引擎 [Ahmia](https://ahmia.fi) 上充滿了廣告，幾乎找不到有價值的信息，除非你真的想買東西。我在上面搜索到的第一個有內容的網站……竟然是之前看到很有趣的 [MayX 的博客](https://mabbs.github.io/) 的鏡像。博主[關於 i2p 的記錄](https://mabbs.github.io/2022/11/23/i2p.html)，也讓我決定繼續看看 i2p。

除此之外，我只能搜到一些零星的博客，大部分都是明網的鏡像，只有[一個説中文的博客](http://lgbtqiadfu5epuzzc52vsmw657srrg4ud3b3fm6wtigono5ii3ldw3qd.onion)是只建在暗網上的，一個十五歲的憂鬱。這讓我想到，以前的小學生的我是多想免費有自己的網站，在自己的電腦上啊，轉來轉去也只接受了支持靜態網頁託管的平台。實際上，暗網也是一種方式。

另一個有趣的網站是 [chan.itmes](https://chan.itinerariummentis.org/)。當然，它也是明網鏡像，不過這或許算是暗網最有代表性的匿名版了吧，我總是在 Ahmia 搜索結果看到它。竟有中文帖文吸引了我的注意，雖然大部分信息還是國際語言英文的。也許是因為網站的主人是中國出身吧，[他的博客](https://blog.itinerariummentis.org/)也很有趣。

説起來，也翻到了疑似 A 島的[島民臨時避難所](http://dqqm5345mwaaquhdexuzbusckwfknjb4lvgsv3eqj7avmzkt7fbw5tid.onion/refuge/)？島民瞎罵中……

## i2p

![i2p Logo](/images/darkweb/I2P_logo_2019.svg)

### 連接方式

**[i2p](https://i2p.net/zh/)** 是另外一個在萬惡之源信息中瞭解到的繞開封鎖方式，但它最後沒有起到這個作用。如果説 Tor 是最流行的暗網網絡，那 i2p 大概就是第二流行的吧！只不過，以隱形互聯網計劃（Invisible Internet Project）為名的 i2p，本身更有支持搭建隱藏網站的意思，在其上的網站也有專有名詞叫作 Eepsite。

關於 i2p 特別的一點在於，它是 Java 寫成的，而 Java 在當今已經可以説是臭名昭著。幸好，它有一個 C++ 的版本 **[i2pd](https://i2pd.website/)**，[Let's Decentralize](https://letsdecentralize.org/setup.html#i2p) 也默認採用了這個實現。

![i2pd Logo](/images/darkweb/i2pd.png)

i2pd 除了內裏語言改變，其包裝也更易於使用。他們提供了安卓和桌面端的瀏覽器，就像 Tor Browser 一樣可以在瀏覽器內使用。其打包在 termux 上也有直接提供。對於 iOS，只有[自己編譯](https://docs.i2pd.website/en/latest/devs/building/ios/)的選項。[社區](https://github.com/SoItsTime/I2PdiOS)上有人製作了應用和 IPA 打包，但實際使用效果慘不忍睹，一個 peer 也連接不上。

### 原理

所謂的 peer，是 i2p 連接的必需品。

### 衝浪

儘管起步如同便秘一般緩慢，Eepsite 的連接卻出奇得快，大概是不需要離開這個網絡的緣故。比較奇特的一點是，作為旅途開始的 i2pd 瀏覽器首頁的大部分網站都是俄語的，或許是因為開發者來自俄羅斯（多麼符合刻板印象）。

## Yggdrasil

![Yggdrasil Logo](/images/darkweb/ygg_logo.svg)

在 i2pd 首頁的其中一個個人網站 [lain.moscow](https://lain.moscow/) 上（哦，又是你，lain），我發現了 **[Yggdrasil](https://yggdrasil-network.github.io/)** 這個關鍵詞，也可以親切地縮寫成 **YGG**。不像 Tor 和 i2p 等大多數暗網，YGG 並未以隱私為宗旨。

### 衝浪

## 其他暗網

在以上三者外，還存在眾多暗網網絡。説到底，暗網究竟是什麼，在這篇文章也還沒下定義。通過以上描述當然可以確定，這不再是違法犯罪窩點的代名詞，而存在許多技術層面的設計。

## 託管一個暗網網站

### 其實是鏡像，使用 Nginx

在看了一些博客後，我也想看看如何參與託管暗網網站。但！首先看看什麼樣的網站適合架設在暗網吧。連接速度常常很慢，又因為匿名帶來的危險，瀏覽時有必要關閉 JavaScript。那麼，還是託管一個靜態網站——託管博客好了。P2P 型的暗網甚至不支持非靜態網站。

在嘗試自己的網站這麼久後，我甚至還沒用過 Nginx，只知道可以架設反代。來把網站反代到幾個暗網網絡，成為鏡像吧。

```

```

### Tor

```

```

### i2p

```

```

### Yggdrasil

對這篇論描述過於私人，論技術過於低劣的文章來説，這也許是原創性最強的一節了。由於將未 root 的 termux 作為服務器，不能提供 Yggdrasil 默認需要的 TUN 接口，也因此無法使用[推薦的軟件](https://github.com/yggdrasil-network/yggdrasil-go)。不過，在他們的 GitHub 主頁，能看到另一個項目 **[Yggstack](https://github.com/yggdrasil-network/yggstack)**。根據 README 描述，這正是我需要的：

> Mainline Yggdrasil implementation uses virtual network interface (TUN) to deliver traffic. While this setup is very powerful and flexible, several use cases are not covered:
>
> - Systems without TUN adapter support
> - System without root / administrator access
> - Web browser access
> 
> Yggstack fills the gap by providing SOCKS5 proxy server and TCP port forwarder functionality similar to TOR router. It also can serve as a standalone network node to connect network segments.

沒有 TUN 適配器、沒有 root 權限、沒有瀏覽器權限（這或許有），這些可以通過 Yggstack 提供的 SOCKS5 代理服務器和 TCP 端口轉發避免。只是沒有配套的小工具，一些查詢和調整可能不太方便。

```

```

## 感想

縱觀這些暗網網絡，一個共同點，也是可以參與暗網這一名詞定義的特點，在於需要安裝一些軟件、配置自己的網絡以連接。從這個意義上講，它簡直就像一般的通訊軟件，兩者安裝統一軟件，便能傳遞未安裝者看不到的信息。不同之處在於，這些技術總是**去中心化**的——名為 Let's decentrailize 的網頁正託管着連接它們的教程。
