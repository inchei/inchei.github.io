+++
title = "在明網之外衝浪"
date = 2026-12-20
toc= true

[extra]
subtitle = "使用 Tor、i2p、YGG 等網絡並嘗試託管的體驗"
+++

幾年前，總覺得已經是很多年前，「**暗網**」這個詞彙在簡體中文互聯網成為了熱詞，作為美麗牆內世界的反面，於是人心惶惶，避之不及。彼時作為全國最無人權的羣體一員，也沒有探索。統計學上看，大概接觸非法組織確實更易置身險境，只是但凡多瞭解一分，就會發現暗網作為玩具也有趣。

實際上，這幾天玩的最初理由很日子人：試圖尋找更多繞開網絡封鎖的方式。在一般通過的帖子指路下才知道，Tor 除了作為訪問暗網的方式，也可以隱藏想前往的**明網**（Clearnet，暗網語境下對無需暗網條件即可訪問的互聯網的稱呼）目的地，從而避免被識別並阻止。可惜由此開始探索到的包括 [Tor](#tor)、[I2P](#i2p)、[Yggdrasil](#yggdrasil) 在內的多種網絡，最終方便這一用途的也只有 Tor。

> TLDR; 如果想直接瀏覽暗網類型並查找説明書，參見：Let's Decentralize 的 *[Setting up your own darknet site](https://letsdecentralize.org/setup.html)*；本文關注個人配置的記錄和體驗，其中技術部分很大一部分來源於 *[Navigating the Dark Web: A Comprehensive Guide to Darknets, Tools, and Intelligence](https://navigating-the-darkweb.readthedocs.io/en/latest/index.html)*，作者雖然是安全出身，講解卻很易懂，也提供了很多有趣的探索結果。

## Tor

![Tor Logo](/images/darkweb/Tor-logo-2011-flat.svg)

### 連接方式

**[Tor](https://www.torproject.org/)** 是最流行的一個暗網網絡，在大眾<small>（知道這點或許也不大眾了）</small>眼中，幾乎是暗網的代名詞。全平台使用對於 Tor 也是最簡單的，The Tor Project 提供[桌面](https://download.torproject.org/tor-browser-for-desktop/)和[安卓](https://download.torproject.org/tor-browser-for-android/)平台的 **Tor Browser** 下載，打開即可在瀏覽器內連接 Tor 網絡；並為安卓提供了 **[Tor VPN](https://download.torproject.org/tor-vpn-for-android/)**，可在其他地方使用 Tor 網絡。對於 iOS 用户，可以使用社區開發的 **[Onion Browser](https://onionbrowser.com/)** 和 **[Orbot](https://orbot.app/)**，都直接可在 App Store 安裝。後者可全局連接 Tor 網絡，也有安卓版本。

如果桌面用户想全局連接怎麼辦呢？他們也提供了 **[Little-t tor](https://download.torproject.org/tor/)**。不過它的連接智能程度不太高。也有社區的 GUI 應用 **[OnionHop](https://github.com/center2055/OnionHop)**。這個社區應用並未像 Onion Browser 和 Orbot 一樣出現在 [Tor Project](https://download.torproject.org/compare-apps/) 的網站上，連接起來似乎也不如上述兩個應用順暢，或許這就是它們出現在這裏的原因吧。在我的環境中，Orbot 在安卓的連接速度比 beta 階段的 Tor VPN 更快。

### 原理

之所以説到智能程度，這涉及到 Tor 的原理。正如 logo 顯示的那樣，Tor 基於**洋葱路由**（onion routing，也是 Tor 全稱 The Onion Router 的由來）。你的機器和需要經過的屬於其他組織和志願者的3個**節點**（relay）各自協商兩組密鑰，一組正向，一組反向，並將信息用所有正向密鑰包成3層。每個節點用自己得到的正向密鑰解開自己的一層，但還剩下其餘的層，再讓信息**跳**（hop）到下一個節點，就像洋葱一樣，只有最後一層的出口節點（exit）才剝開了足夠的皮，知道你要去哪，但因為經過了這麼多週轉，它不知道你來自哪裏——只有第一層的入口節點（guard）知道。當信息傳回時，先前經過的節點又使用各自得到的反向密鑰，一層層把信息包裹起來，傳到你的機器時，用 3 個反向密鑰解鎖即可看到信息。

![Tor Circuit Diagram（圖源：[Tga.D](https://commons.wikimedia.org/wiki/File:Tor_Circuit_Diagram.svg)，CC BY-SA 4.0，經深色模式修改）](/images/darkweb/Tor_Circuit_Diagram.svg)

如果目的地不需要离开 tor 网络，即目的地是 `.onion` 结尾的暗网，為了實現訪問明網不能做到的匿名，過程更加複雜。連接由暗網站點，即**洋葱服務**（Onion Service，或隱藏服務，Hidden Service）主動發起，它會連接3個不同的節點，作為自己的**介紹點**（Introduction Points），再把自己的**簽名**和3個介紹點的地址發送給記錄這些信息的目錄服務器（OSDir），存儲在[分佈式散列表](https://zh.wikipedia.org/zh-cn/%E5%88%86%E6%95%A3%E5%BC%8F%E9%9B%9C%E6%B9%8A%E8%A1%A8)（**DHT**，distributed hash table）中。DHT 技術最典型的運用可能是 BT 下載，為節點分配 ID，將內容按照散列值與 ID 計算的接近程度存儲在對應節點，實現無需查表即可逐步找到分散各處的內容。

他人需要訪問時，先由 DHT 找到簽名和介紹點列表，通過 `.onion` 網址與簽名計算認證身份，另連接一個新的節點作為**會合點**（Rendezvous Point，來自法語），生成一個臨時密文，一份交給會合點，一份連同會合點信息交給其中一個介紹點，後者會把收到的信息發送給洋葱服務。確認訪客可信後，洋葱服務就帶着臨時密文連接會合點，若密文對應，則開始通過會合點與訪客傳遞信息。整個過程，所有提及的「連接」實際都經過了3跳，因此最後是6跳的傳遞。

![Tor circuit for a client accessing an Onion Service（圖源：[*Navigating the Dark Web* by Sébastien Damaye, Fig. 23](https://navigating-the-darkweb.readthedocs.io/en/latest/chapter2_tor.html)）](/images/darkweb/Tor_Onion_Service_Circuit.svg)
{.dark-invert}

入口節點掌握使用者的信息，可靠性十分重要。初始化時，自機會通過 Tor 提供的[權威目錄服務器](https://spec.torproject.org/intro/index.html#:~:text=directory%20authority,-servers)獲取可靠節點，並長期使用。別有用心之人只要根據目錄把有限的可靠節點幹掉，便能阻止訪問 Tor 網絡了。對此，Tor 保留了一些非公開的入口節點，即**網橋**（Bridge），可通過郵件、Telegram 等方式獲取。在一些地區，和網橋的連接也會被識別並封鎖，Tor 提供了[可插拔傳輸](https://support.torproject.org/tor-browser/circumvention/unblocking-tor/)（Pluggable Transport）避免識別。在各種 Tor 軟件的設置裏，也能看見這些方式：

- **WebTunnel**：通過偽裝成常規 HTTP 流量連接；
- **snowflake**：借用 WebRTC，通過附近的可連接 Tor 網絡的用户連接，在 Orbot 裏你也能選擇開啓成為一個雪花（snowflake）；
- **meek**：使用一些大廠 CDN 偽裝目的地（域前置），速度最慢，但也許是最後能用的那個；
- **obfs4**：正如名字所示，進行流量混淆，但似乎在大陸地區基本無效。

所謂的智能，就是自動嘗試這些方式連接。奇怪的是，在各個平台上嘗試，總是在移動設備使用 Orbot 最快，不知道是巧合還是有原理所在。

除了直接幹掉入口節點，只要掌握足夠多節點作為蜜罐，即可分析識別，於是部分教程會推薦關閉一些地區的節點連接。[2019 年的 Tor 文檔](https://2019.www.torproject.org/docs/faq#ChooseEntryExit)出於匿名性考慮反而不建議這麼做，畢竟修改配置本身就是一種指紋，而且高風險地區的列表較真起來遠遠不止那幾個。<small>往好處想，如果普通用户增加，連接到蜜罐的概率也會降低吧。</small>

### 衝浪體驗

作為最知名的暗網網絡，Z-Library、Reddit 在內的許多服務都有 Tor 網絡服務，可以在[維基百科](https://en.wikipedia.org/wiki/List_of_Tor_onion_services)查看列表。

儘管一般連接速度還可以，但可能因為路途更遠，訪問 `.onion` 網站並不是很快。此外，最大的 Tor 網絡搜索引擎 [Ahmia](https://ahmia.fi) 上充滿了廣告，幾乎找不到有價值的信息，除非你真的想買東西。我在上面搜索到的第一個有內容的網站……竟然是之前看到很有趣的 [MayX 的博客](https://mabbs.github.io/) 的鏡像。博主[關於 I2P 的記錄](https://mabbs.github.io/2022/11/23/i2p.html)，也讓我決定繼續看看 I2P。

除此之外，我只能搜到一些零星的博客，大部分都是明網的鏡像，只有[一個説中文的博客](http://lgbtqiadfu5epuzzc52vsmw657srrg4ud3b3fm6wtigono5ii3ldw3qd.onion)是只建在暗網上的，一個十五歲的憂鬱。這讓我想到，以前的小學生的我是多想免費有自己的網站，在自己的電腦上啊，轉來轉去只能接受了支持靜態網頁託管的平台。實際上，暗網也是一種方式。

另一個有趣的網站是 [chan.itmes](https://chan.itinerariummentis.org/)。當然，它也是明網鏡像，不過這或許算是暗網最有代表性的匿名版了吧，我總是在 Ahmia 搜索結果看到它。竟有中文帖文吸引了我的注意，雖然大部分信息還是國際語言英文的，也許是因為網站的主人是中國出身，[他的博客](https://blog.itinerariummentis.org/)也很有趣。

説起來，也翻到了疑似 A 島的[島民臨時避難所](http://dqqm5345mwaaquhdexuzbusckwfknjb4lvgsv3eqj7avmzkt7fbw5tid.onion/refuge/)？島民瞎罵中……

## I2P

![I2P Logo](/images/darkweb/I2P_logo_2019.svg)

### 連接方式

**[i2p](https://i2p.net/zh/)** 是另外一個在萬惡之源信息中瞭解到的繞開封鎖方式，但這方面實際效果不佳。如果説 Tor 是最流行的暗網網絡，那 I2P 大概就是第二流行的了。只不過，以隱形互聯網計劃（Invisible Internet Project）為名的 I2P，本身有偏向搭建隱藏網站的意思，在其上的網站也有專有名詞叫作 **eepsite**。

關於 I2P 特別的一點在於，它是 Java 寫成的，而 Java 在當今已經可以説是臭名昭著。幸好，它有一個 C++ 的版本 **[i2pd](https://i2pd.website/)**，佔用更小，[Let's Decentralize](https://letsdecentralize.org/setup.html#i2p) 也默認採用了這個實現。

![i2pd Logo](/images/darkweb/i2pd.png)

i2pd 除了內裏語言改變，其包裝也更易於使用。他們提供了桌面端的瀏覽器，就像 Tor Browser 一樣可以在瀏覽器內使用，還有安卓版的 VPN 軟件。有趣的是，安卓版專門提供了未使用 LLM 編程的舊版。對於 iOS，只有[自己編譯](https://docs.i2pd.website/en/latest/devs/building/ios/)的選項。[社區](https://github.com/SoItsTime/I2PdiOS)上有人製作了應用和 IPA 打包，但實際使用效果慘不忍睹，一個 peer 也連接不上。

### 原理

**peer** 是 I2P 連接的必需品，和 Tor 連接中的節點有相似之處。I2P 路由的結構就像來回路徑不固定的洋葱路由。啓動階段，I2P 通過補種由專用服務器找到一些 peers，即自機之外的 **router**，建立多個隧道（tunnel），包括**入站隧道**（inbound tunnel）和**出站隧道**（outbound tunnel），這導致部分地區需要在初始化時通過其他方式繞開封鎖。

每 10 分鐘，隧道會過期重建，結合對 peer 的歷史表現考察，抵禦不可靠的第一跳 peer。需要訪問站點時，在已知 peers 分享的 DHT **netDb** 找到目標站點的 **leaseSet**，其中記錄了目標站點的入站隧道入口（gateway）和剩餘壽命等信息，便於自己的出站隧道末端與之建立連接。

![Two types of tunnels exist: inbound and outbound（圖源：[I2P](https://i2p.net/en/docs/overview/tunnel-routing)，CC BY-SA 4.0）](/images/darkweb/tunnels.svg)

多個 router 之間的連接，都經過了類似洋葱路由的層層加密和解密。實際上，I2P 所使用的**大蒜路由**（garlic routing）被定義為洋葱路由的擴展，每個大蒜訊息可以有 3 個蒜瓣（**clove**）：一個基礎的發起請求的 clove，與兩個有時使用的 cloves，包括傳回自機的投遞狀態消息，以及將自機的 leaseSet 記錄在服務端的數據庫存儲消息，使得服務端返回訊息無需再查 netDb。雖然概念上是一個訊息，但邏輯上是不同的傳輸，只是在目的地解開前是同路人。

![Garlic Message Cloves（圖源：[I2P](https://i2p.net/en/docs/overview/garlic-routing)，CC BY-SA 4.0）](/images/darkweb/garliccloves.svg)

至於突破封鎖，完全是附加的功能，就和在一般服務器製作代理一樣，一些 I2P 用户會把自己的 router 作為出口代理（**outproxy**），因為 I2P 本身匿名，自然也避開了目的地的識別和封鎖。

### 衝浪體驗

i2pd 瀏覽器首頁有 [outproxy 的列表站點](http://outproxys.i2p/)，這些 outproxy 對應的 eepsite 常常就寫了使用方式，速度很慢，但至少可以看維基百科。奇特的一點是，作為旅途開始的 i2pd 瀏覽器首頁的大部分 eepsite 都是俄語的，或許是因為主要開發者來自俄羅斯<small>（多麼符合刻板印象）</small>。因為語言障礙，許多看起來有意思的網站無法詳細知道內容，而剩下的大多也同時是 Tor 站點，沒有使用 I2P 的必要。如果掌握了俄語，也許會再來這看看。

I2P 也有類似 Ahmia 的[搜索引擎](https://navigating-the-darkweb.readthedocs.io/en/latest/chapter3_i2p.html#search-engines)，比 Tor 網絡廣告少許多，但實際使用時許多都 `Host is down`，只成功了 [Shmoogle](http://shmoogle.i2p/)。搜到的網站，許多也 `Host is down`，真是令人悲傷。

## Yggdrasil

![Yggdrasil Logo](/images/darkweb/ygg_logo.svg)

### 連接方式

在 i2pd 首頁的其中一個個人網站 [lain.moscow](https://lain.moscow/) 上<small>（哦，又是你，[lain](https://bgm.tv/subject/2582)）</small>，我發現了 **[Yggdrasil](https://yggdrasil-network.github.io/)** 這個關鍵詞，也可以親切地縮寫成 **YGG**。這個名字來自北歐神話，[不少次被各國 ACG 借用過](https://moegirl.uk/%E4%B8%96%E7%95%8C%E6%A0%91)，意思是「世界樹」。

不像 Tor 和 i2p 等大多數老資歷暗網網絡，YGG [並未以匿名為宗旨](https://yggdrasil-network.github.io/faq.html#is-yggdrasil-anonymous)，而是作為分佈式網絡的實驗項目存在，也因此在[下載頁](https://yggdrasil-network.github.io/installation.html)盡力提供了各種平台支持，包括 FreeBSD 和 OpenWrt。可惜 iOS 目前只有 TestFlight，[社區不久前有新的 APP](https://forum.yggdrasil.link/index.php?PHPSESSID=0f18c47b2f286f866c530b6290228f6d&topic=213.0) 發佈，也不方便安裝。Windows 版的使用很新奇，會安裝一個系統服務，同時需要修改配置文件，竟在這系統上給人一種 Unix-like 的感覺。

如果目的是連接互聯網上其他人的 YGG 節點，安裝好後還要額外配置 `Peers`，在人人可添加的 [Public Peers](https://publicpeers.neilalexander.dev/) 列表找到臨近地區的 peer 加入列表即可，具體應參考[官方文檔](https://yggdrasil-network.github.io/documentation.html)。東亞地區目前似乎只有日本和台灣有人加入。

值得一提的是，[YGG 和 Cloudflare Warp 等軟件存在衝突](https://yggdrasil-network.github.io/faq.html#does-yggdrasil-work-alongside-an-existing-vpn)，實際使用時和我的 FlClash 也有衝突，出現問題也正常。如果有頻繁同時使用的需求，或許應該試試使用代理實現的 [Yggstack](#yggdrasil-1)。

### 原理

既然是分佈式網絡，YGG 也依賴各個節點，每個點由生成的公鑰截取部分轉為 `200::/7` 段上各自的 IPv6 地址。傳輸時，信息沿着已連接的節點試圖尋找拓撲學最近的路徑，到達目的地。不像一些 P2P 網絡主動尋找 peers 並交換信息，YGG 以手動配置或局域網等本地網絡內發現的方式添加 peers。特殊之處在於尋路方式：傳統網絡在涉及規模較大時需要 ISP 等機構的 BGP 參與分層路由；過去的其他路由實驗項目使用廣播之類的方式路由，難以負擔大規模網絡的節點數量；而 YGG 使每個節點參與路由，用[布隆過濾器](https://zh.wikipedia.org/wiki/Bloom_filter)記錄是否通向某節點，利用與數據鏈路層避免迴環常用的 [STP](https://en.wikipedia.org/wiki/Spanning_Tree_Protocol) 類似的生成樹，在其間使用 [greedy routing](https://en.wikipedia.org/wiki/Small-world_routing#Greedy_routing)，使拓撲發生改變時及時生成有效的新路線。因為不涉及影響連接的匿名處理，而且有些複雜，基本屬於算法領域，沒有繼續研究，可以參考[官方博客](https://yggdrasil-network.github.io/blog.html)。

理論上，也可以在 YGG 上運行代理服務器，但沒有匿名功能，面對非服務端的封鎖就沒太大意義了。不過，[YGG 支持疊加 I2P 和 Tor](https://yggdrasil-network.github.io/faq.html#does-yggdrasil-work-with-networks-like-tor-or-i2p)，[i2pd 支持疊加 YGG](https://docs.i2pd.website/en/latest/tutorials/yggdrasil-only-mode/)，如果 i2pd 連接出現問題或想避開一些蜜罐，説不定也是解決方案。

### 衝浪體驗

和 I2P 面臨的情況一樣，YGG 站點大多也是鏡像，同時有 Tor 站點和 I2P 站點，最開始發現它的網站也是其中一員。同時，YGG 沒有易發現的搜索引擎，只有一個龐大的沒有索引的[結構網](http://51.15.204.214/)，起點完全在[官網的列表](https://yggdrasil-network.github.io/services.html)以及[社區的列表](https://cat.yggno.de/)上，想必遺漏非常多。此外<small>（又一次刻板印象地）</small>，社區中使用大量俄語<small>，而我有不接受機翻閲讀的強迫行為</small>。YGG 還有一個事實上是其前身的基於 YGG 開發者原先參與貢獻的 [CJDNS](https://github.com/cjdelisle/cjdns) 的 [Hyperboria](https://hyperboria.net/) 網絡，2015 年前後發生了一波遷移。

列表中有幾個搜索引擎，其中樸實無華毫無 CSS 的 [meshsearch](http://[200:e09b:7575:f2cd:3496:e5c0:c45f:4248]/meshsearch/) 最好用。唯二的中文站中有一個冷冷清清的[中文論壇](http://[201:cc14:d6c4:c15d:ce26:495c:2768:3398]/)（加油啊開論壇的），另一個竟然是一眼 AI Agent 的傑作。我都能想象它被下了什麼命令：請寫一個示例網站，使我在外面也能訪問。至於為何會找到這犄角旮旯的 YGG……也許他用了俄羅斯網絡？有些詭異，同時不禁感嘆這種角落也無法避免污染。

如果只是想架網站的小學生，這大概才是最好選擇吧？速度比匿名網絡快多了，<small>而且很酷啊，直接用 IPv6 基礎設施什麼的，地址也是[廢棄的 IPv6 區段](https://yggdrasil-network.github.io/faq.html#will-yggdrasil-conflict-with-my-network-routing)，還有大網圖看。</small>

![文章寫作中截圖的大網圖，即前文那個沒有索引的結構網](/images/darkweb/ygg_web.png)
{.dark-invert}

## 其他暗網

在以上三者外，還存在眾多暗網網絡。説到底，暗網網絡究竟是什麼，在這篇文章也還沒下定義。通過以上描述當然可以確定，它們不是違法犯罪窩點，且技術層面的設計很重要。按照[維基百科](https://en.wikipedia.org/wiki/Darknet)的説法，暗網網絡：

1. 是依賴現有互聯網設施的覆蓋網絡；
2. 需要經過特定配置、使用特定軟件或特別授權；
3. 往往有自己的傳輸協議。

或許已有人注意，文章有意區分**暗網網絡**（darknet）和**暗網**（dark web）。這姑且不是切割暗網上犯罪行為的把戲，兩者的區別簡單講在於，暗網網絡除了託管網站，也可以運行郵件、文件傳輸協議等。在一些 P2P 文件下載受到版權限制嚴重的地區，下載文件才是暗網網絡的主要用途。維基百科將 darknet 中文寫作「黑暗網絡」，實在令人迷惑，堪比剛果和剛果民主共和國、剛果共和國<del>，以及某個可能在暗網開更合適的玩笑</del>，雖然我的譯法也不太準確……

如此一來，一些不會聲稱自己屬於暗網網絡的系統也可納入其中。可以借用 Let's Decentrailize 對「[標準網絡棧替代](https://letsdecentralize.org/setup.html)」（在這個定義下，這些替代就屬於暗網網絡）的分類：

1. 路由網絡（routing network），使用特別的路由方式，上文詳細介紹的均屬此列；
2. P2P（Peer-to-peer）網絡，採用經典的類似 BT 下載的 P2P 形式，但存儲的是網站，如 **ZeroNet**、**Hyphanet**、**IPFS**；
3. 使用特別協議的網絡，如 **Gopher**、**Gemini**。

因佔用存儲空間，我不是很想參與 P2P 網絡。這一列表中 [IPFS](https://ipfs.tech/) 可能是最有名的了吧？大概因為用於存儲文件，而且可以關聯區塊鏈實現永久證據文件保存，早就有所耳聞。[Hyphanet](https://www.hyphanet.org/) 在早期中文互聯網似乎小有名氣，那時叫作 Freenet，也是我唯一多看了幾眼的一個。網站大多來自十多年前，上面的博客叫 **flog**。如果想體驗 Neocities 式的復古網絡，這也是一个去處。雖説到處下載給人以可以長久儲存的錯覺，但根據 [Sébastien Damaye 書中提及的調查](https://navigating-the-darkweb.readthedocs.io/en/latest/chapter4_hyphanet.html#id96:~:text=According%20to%20a%20study%20performed%20by%20%E2%80%9CFreenet%20data%20stats%E2%80%9D%20since%202024%2C%20based%20on%20data%20collected%20from%20the%20%E2%80%9CFreefiles%E2%80%9D%20index%2C%20Hyphanet%20loses%20around%203%20GiB%20of%20file%20data%20every%20day)，2024 年 Hyphanet 每天丟失 3GiB 的文件，如果某個網站沒被大的索引站收錄，肯定命不久矣。而且，其內容安全完全依賴用户判断，雖然竟然看到了《ゆるゆり》前十三卷的資源，還是沒按下下載。至于 ZeroNet，它已經停止更新很久了，讓我們永遠懷念……即便只是隨便瀏覽一番，它們也在硬盤上留下了眾多文件，如果是我自己這讓別人佔用網絡傳輸都嫌太過分的個人網站，還是不要參與了。

作為協議派代表的 Gopher 和 [Gemini](https://geminiprotocol.net/)，我第一次瞭解還是在很喜歡看的中文博客極客死亡計劃上，[一篇文章](https://www.geedea.pro/article/search-engines/#%e6%b7%b7%e6%b2%8c%e5%88%9d%e5%bc%80%e7%9a%84%e4%ba%92%e8%81%94%e7%bd%91)介紹了 Gopher 在 HTTPS 誕生之前給訪客指路的歷史，還由此看到了[另一個博客對 Gemini 的介紹和自己 Gemini 站點（**膠囊**）建設的描述](https://blog.cytrogen.icu/posts/d823.html)<small>（這也是個好看的博客）</small>。我嘗試用前者提及的 [Bombodillo](https://bombadillo.colorfield.space/) 訪問了後者的膠囊……回到多年以前那個打開 w3m 的時刻，受到協議限制，這些膠囊只有極簡的文字和鏈接。

不過，前述衝浪中發現的其中一個博客[也提及了 Gemini](https://xn--gckvb8fzb.com/gemini-is-solutionism-at-its-worst/)<small>（這又是個好看的博客）</small>，在前文介紹的四年前，對其進行了無情批判：如果 HTTP 就能做到傳輸同樣的內容，為何造輪子，只為使用另一種 Markdown 呢？自覺對內容進行限制，最多訪客加上普通 HTTP 瀏覽器的渲染插件就好了，否則只是小圈子自嗨。秉着不造輪子的執念，我還挺同意這個觀點的。但關於小圈子自嗨的部分，其實任意單純的暗網網絡都無法避免，畢竟需要額外的配置或軟件。如果不是處於受封鎖的環境，而尋找繞開封鎖的方式，我也不會開始這番研究的。

## 託管一個暗網網站

### 其實是鏡像，使用 Nginx

在看了一些博客（或 Onion Service，或 eepsite，或 flog， 或膠囊……）後，我也想看看如何參與託管暗網網站。但！首先看看什麼樣的網站適合架設在暗網吧。連接速度常常很慢，又因為匿名帶來的危險，瀏覽時有必要關閉 JavaScript，而且沒有 CDN 保護。那麼，還是託管一個靜態網站——託管博客好了。要知道一些 P2P 型的暗網甚至不支持非靜態網站。

在嘗試自己的網站這麼久後，我甚至還沒用過 Nginx，只知道可以架設反代。來參考 [I2P 的指引](https://i2p.net/zh/docs/guides/mirroring-guide/)，把網站反代到幾個暗網網絡，成為鏡像吧。

<details><summary>個人用配置</summary>

```nginx
server {
  listen      127.0.0.1:8080;
  server_name localhost;

  server_tokens off;

  location / {
    proxy_pass https://iccci.cc.cd;

    proxy_ssl_server_name on;
    proxy_ssl_name iccci.cc.cd;
    proxy_redirect https://iccci.cc.cd/ $scheme://$http_host/;

    proxy_set_header X-Forwarded-For "";
    proxy_set_header X-Real-IP "";

    proxy_hide_header Strict-Transport-Security;
    proxy_hide_header X-Powered-By;
    proxy_hide_header Server;

    proxy_connect_timeout 60s;
    proxy_read_timeout 120s;
    proxy_send_timeout 60s;
  }

  location = /bangumi-wiki-scripts {
    return 404;
  }

  location ^~ /bangumi-wiki-scripts/ {
    return 404;
  }
}
```
</details>

### Tor

可以直接在 termux `pkg i tor`，會自動建立 runit 服務及其 log。在 tor 的啓動日誌可以看到 `torrc` 配置文件的位置，其中搜尋 `hidden service` 即可找到相關説明，包括配置方法和最終地址。Tor Project 的網站也提供了[更完整的指引](https://community.torproject.org/onion-services/setup/)，包括如何加強匿名和服務器安全，以及使用 [OnionShare](https://onionshare.org/) 更簡單地託管不頻繁更新的靜態站點等。

如果想要[更可識別的地址](https://community.torproject.org/onion-services/advanced/vanity-addresses/)，可以用 [mkp224o](https://github.com/cathugger/mkp224o) 暴算 key 的前幾位，這對我就沒有必要了……對於鏡像，更好的使識別更容易的方式是在明網站上使用 Tor Browser 支持識別的 [Onion-Location](https://community.torproject.org/onion-services/advanced/onion-location/) 頭，在無法設置頭的情況下，也能用[對應的 `<meta>` 標籤](https://community.torproject.org/onion-services/advanced/onion-location/#:~:text=Using%20an%20HTML%20%3Cmeta%3E%20attribute)，只是實際表現上看，似乎會造成識別更慢。

### I2P

i2pd 也可直接 `pkg i i2pd` 安裝，但需要自行配置 runit 服務。作為重寫的項目，[i2pd 文檔](https://docs.i2pd.website/en/latest/)很完善，[eepsite 的配置](https://docs.i2pd.website/en/latest/tutorials/http/#host-anonymous-website)也在其中，在控制枱網頁即可查看 `.b32.i2p` 地址。

I2P 的個性地址生成看起來更有希望一些，也在文檔裏有記載：提交計算好的申請給地址簿站點如 [reg.i2p](http://reg.i2p) 收錄，其他人訪問時到地址簿查到，或他們直接保存過這整個地址簿，就可以訪問了。生成可信申請用的工具 [i2pd-tools](https://github.com/PurpleI2P/i2pd-tools) AUR 包似乎出現了問題，但自己編譯也沒有多少問題。據 reg.i2p 説明，長時間無法訪問的 I2P 站點可能會被撤銷個性地址，這個地址還可以分配給他人，這不太有自信維持，畢竟經過體驗自己都不再有興趣頻繁瀏覽 eepsite 了，然而按照 [Sébastien Damaye 2024 年的統計](https://navigating-the-darkweb.readthedocs.io/en/latest/chapter3_i2p.html#thoughts-about-i2p:~:text=Only%2012%25%20of%20the%20eepsites%20indexed%20by%20reg%2Ei2p%20are%20alive)，上面只有 12% 的站點是可達的，在我計算時，這個數字是 1309 / 9652 = 13.6%，或許也不用憂慮。

### Yggdrasil

對這篇論描述過於私人，論技術過於低劣的文章來説，這也許是原創性最強的一節了。由於將未 root 的 termux 作為服務器，不能提供[成為 Yggdrasil 可達節點默認需要的 TUN 接口](https://yggdrasil-network.github.io/faq.html#can-i-run-an-yggdrasil-router-without-a-tun-interface)，也因此無法使用[推薦的軟件](https://github.com/yggdrasil-network/yggdrasil-go)託管。不過，在他們的 GitHub 主頁，能看到另一個項目 **[Yggstack](https://github.com/yggdrasil-network/yggstack)**。根據 README 描述，這正是我需要的：沒有 TUN 適配器、沒有 root 權限、沒有瀏覽器權限（這或許有），這些可以通過 Yggstack 提供的 SOCKS5 代理和 TCP 端口轉發避免。只是沒有配套的小工具，一些如 `yggdrasilctl getPeers` 的查詢和調整可能不太方便。直接使用 [Releases](https://github.com/yggdrasil-network/yggstack/releases) 提供的各種架構的二進制文件，它甚至提供了安卓，感人。

根據 `./yggstack -help` 的結果，提供 `-remote-tcp` 參數即可。

```sh
./yggstack -useconffile yggdrasil.conf -remote-tcp 80:127.0.0.1:8080
```

YGG 地址可在 log 查看。

## 小結

縱觀這些暗網網絡，一個共同點，也是可以參與暗網這一名詞定義的特點，在於需要安裝一些軟件、配置自己的網絡以連接。從這個意義上講，它簡直就像一般的通訊軟件，兩者安裝同一軟件，便能傳遞未安裝者看不到的信息——廣義上，這些軟件確實也算暗網。不同之處在於，這些技術總是**去中心化**的——名為 Let's Decentrailize 的站點正託管着連接它們的教程；更日子人地來説，可以不受監管和限制，從形式到內容，任意託管，還能最大限度利用現有基礎設施，從 curl 到瀏覽器、BT 軟件。可惜實際原理上，除了自身無法匿名的 YGG 和一些把安全責任交給用户的網絡，很難實現完全去中心化，總有權威初始化的過程。同時，除了極少數如 YGG 的網絡設計為可以其他介質自行組網，大部分暗網網絡仍受制於所在的互聯網，運營商等底層介入無法避免。

為了加快匿名暗網的訪問速度，順便完成了一些積壓的博客計劃：將字體替換成一頁一文件，避免谷歌侵佔，又設置了 `<picture>` 圖片回退，順便因為對 HTML 進行後處理麻煩，還是屈從了，從語法簡單的 [Zola](https://www.getzola.org/) 換成了大家最喜歡的有 [Markdown 渲染鈎子](https://gohugo.io/render-hooks/)的 [Hugo](https://gohugo.io/)，等等等等。

如果運氣好網絡好，現在這個網站可以在 Tor、I2P、YGG 這三個暗網網絡上訪問了。我在每個網頁底部都添加了對應的地址，同時也留下了明網的地址。如果你在 Tor Browser 上訪問，還可以在地址欄看到洋葱標誌，跳轉到 Tor 鏡像；或根據配置，你已經到了 Tor 鏡像。不知這裏是否會作為暗網網站被人第一次發現呢？也許，也許，希望這讓暗網世界更精彩一些。

準備結束研究時，才看到 xkcd 最新一期的漫畫 *[Internet Friends](https://xkcd.com/3338/)*。它們也有機會成為漫畫裏的那個神奇協議，保護網絡的天真與原始嗎？至少現在，我玩得很開心。<span style="color:transparent">如果巧合到有朋友也有自己的 YGG 節點，我們可以直接 peer 一下喔。</span>

![*I know about protocols.*（圖源：[xkcd #3338](https://xkcd.com/3338/)，CC BY-NC 2.5）](/images/darkweb/internet_friends.png)

<details><summary>其他閲讀材料</summary>

- [How do Onion Services work?](https://community.torproject.org/onion-services/overview/) - Tor Project
- [Tor Metrics](https://metrics.torproject.org/)
- [Garlic Routing](https://i2p.net/en/docs/overview/garlic-routing/) - I2P
- [I2P: A Scalable Framework for Anonymous Communication](https://i2p.net/en/docs/overview/intro/) - I2P
- [Implementation](https://yggdrasil-network.github.io/implementation.html) - Yggdrasil Network
- [Yggdrasil_(network)](https://en.wikipedia.org/wiki/Yggdrasil_(network)) - Wikipedia
- [HowTo Ygg: инструкции, статьи, шпаргалки (Yggdrasil wiki)](https://yggwiki.cc/)
</details>
