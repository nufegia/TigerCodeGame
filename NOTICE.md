# 来源与许可

本项目由 nufegia 维护。原创程序代码、文档、阿虎及其对手、背景、武器和动画美术按 [MIT](LICENSE) 分发。以下内容有各自的权利和使用条件。

## 虎码与拆分

- [虎码输入方案](https://www.tiger-code.com/)由 ID;Peace B 设计。方案名称与标识归各自权利人所有。
- `public/data/tigerFullDict.json` 包含 103,460 个单字的编码，部分记录包含简码和拆分。维护者已确认本项目具有全表分发许可。这里的 MIT 许可不授予第三方数据的额外权利。需要单独使用码表时请核对上游条款。
- `public/data/pinyinIndex.json` 为查字页使用的全量拼音索引（覆盖 44,370 个汉字及多音字、声调），由[生成脚本](scripts/build_pinyin_index.py)基于 [mozillazg/pinyin-data](https://github.com/mozillazg/pinyin-data)（MIT 许可）与 `tigerFullDict.json` 交叉生成。
- `src/data/forgeChars.json` 为训练字数据，`src/data/officialGlyphCodes.json` 为字形与编码的对应关系。公开版保留项目使用的训练和查字数据。
- 字根顺序、编码和变体参照[虎码练习页](https://www.tiger-code.com/practice/base)和 [hanzi-chai 的虎码示例](https://github.com/hanzi-chai/hanzi-chai/blob/main/examples/huma.yaml)。`src/data/radicals.json` 经分组与对齐，`src/data/extraGlyphSvgs.json` 含根据该示例和[拆分系统字形数据](https://chaifen.app/data/0.4.0/repertoire.json.deflate)转换的六个补充字形。[处理脚本](scripts/prepare_assets.py)记录了生成过程，运行游戏无需执行。来自 hanzi-chai 的 GPL 材料保留其 [GPL-3.0 许可](public/licenses/hanzi-chai-GPL-3.0.txt)。

## 字体

- [Chai Sans](https://github.com/hanzi-chai/font) 由汉字自动拆分系统提供。使用上游构建脚本生成 Web 字体，按 [SIL OFL 1.1](public/licenses/ChaiSans-OFL.txt) 分发。
- TigerCJK 为[遍黑体](https://github.com/Losketch/Plangothic-Project) P1、P2 的字形子集。使用 [fontTools 脚本](scripts/build_plangothic_slices.py) 按字符范围分片、改名、转换为 WOFF2，保留 [SIL OFL 1.1](public/licenses/TigerCJK-OFL.txt)。原字体保留名称仅用于来源说明和引用本机原版字体。
- 页面通过 jsDelivr 加载[小米 MiSans](https://hyperos.mi.com/font/) 的样式和字体文件。该服务可收到浏览器发出的字体请求。仓库不含 MiSans 字体文件。

## 网页依赖

React、React DOM、Scheduler、Lucide React 和 Tailwind CSS 的授权见[依赖声明](public/licenses/dependencies.txt)。构建依赖和版本见 [package-lock.json](package-lock.json)。
