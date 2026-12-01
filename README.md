# DSH Images 玩法合辑（合规公开版）

把公开提示词库中**许可明确、可再分发**的部分整理成 **DSH Images** 的「玩法索引」格式（`format: 1`）。

- **公开索引**：1527 条，11 个来源
- 只收录许可明确、可再授权的来源
- 发布前会做内容审核，不合适的条目不进入索引

## 订阅地址

| 方式 | 地址 |
|---|---|
| jsDelivr（固定版本） | `https://cdn.jsdelivr.net/gh/shangdao-chen/dsh-images-recipes-collection@v5.1.0/index.json` |
| jsDelivr（跟随更新） | `https://cdn.jsdelivr.net/gh/shangdao-chen/dsh-images-recipes-collection@main/index.json` |
| GitHub raw（国内可能慢） | `https://raw.githubusercontent.com/shangdao-chen/dsh-images-recipes-collection/main/index.json` |

单独订阅某个来源：

```
https://cdn.jsdelivr.net/gh/shangdao-chen/dsh-images-recipes-collection@v5.1.0/by-source/banana-prompt-quicker.json
```

> jsDelivr 对 `@main` 有边缘缓存（最长 12 小时）；版本 tag 是 immutable，不会自动更新。
> 需要立即生效请用 GitHub raw 或新版本 tag。

## 收录来源（1506 条）

| 来源 | 上游 | 许可 | 条数 |
|---|---|---|---:|
| Banana Prompt Quicker | [glidea/banana-prompt-quicker](https://github.com/glidea/banana-prompt-quicker) | MIT | 279 |
| Freestylefly GPT Image 2 | [freestylefly/awesome-gpt-image-2](https://github.com/freestylefly/awesome-gpt-image-2) | MIT | 417 |
| Awesome GPT Image | [ZeroLu/awesome-gpt-image](https://github.com/ZeroLu/awesome-gpt-image) | MIT | 46 |
| Awesome GPT-4o Image Prompts | [ImgEdify/Awesome-GPT4o-Image-Prompts](https://github.com/ImgEdify/Awesome-GPT4o-Image-Prompts) | MIT | 68 |
| YouMind GPT Image 2 | [YouMind-OpenLab/awesome-gpt-image-2](https://github.com/YouMind-OpenLab/awesome-gpt-image-2) | CC BY 4.0 | 120 |
| YouMind Nano Banana Pro | [YouMind-OpenLab/awesome-nano-banana-pro-prompts](https://github.com/YouMind-OpenLab/awesome-nano-banana-pro-prompts) | CC BY 4.0 | 124 |
| Awesome Nano Banana Pro | [ZeroLu/awesome-nanobanana-pro](https://github.com/ZeroLu/awesome-nanobanana-pro) | MIT（上游 LICENSE）/ CC BY 4.0（README）冲突，按两者同时满足 | 58 |
| Awesome GPT4o Images | [jamez-bondos/awesome-gpt4o-images](https://github.com/jamez-bondos/awesome-gpt4o-images) | CC BY 4.0（有 NOTICE 例外） | 84 |
| Awesome Nano Banana Images | [PicoTrex/Awesome-Nano-Banana-images](https://github.com/PicoTrex/Awesome-Nano-Banana-images) | Apache-2.0 | 70 |
| Reviral GPT Image Prompts | [Reviral-ai/gpt-image-prompts](https://github.com/Reviral-ai/gpt-image-prompts) | MIT | 253 |
| Nano Banana Prompts | [erujt71i1lx/nano-banana-prompts-pt](https://github.com/erujt71i1lx/nano-banana-prompts-pt) | MIT | 8 |

完整的版权声明、许可全文与修改说明见 [THIRD_PARTY_LICENSES.md](./THIRD_PARTY_LICENSES.md)。

## 内容审核

发布前会做内容审核，不符合要求的条目不进入索引。如发现问题内容，请通过 [TAKEDOWN.md](./TAKEDOWN.md) 举报。

## 自动更新

`.github/workflows/rebuild.yml` 每周一 03:00 UTC 重新拉取上游、转换、安全过滤、生成公开子集并提交；
发布前有多重保护：格式校验失败、空索引、条数不足、文件超过 20 MB、by-source 合计不符，都会让工作流失败而不提交。

## 已知限制

- 只收录各来源中通过安全过滤的条目；条数会随上游更新变化。
- 部分条目依赖参考图（`inputs`），使用时需要自备类似图片。
- 部分条目带 `{{占位符}}`，可填空；其余是「一键复刻」型。
- 封面是外链，不随仓库分发；原始 CDN 失效时只影响缩略图。
- 索引源每周刷新，更新不是即时。

## 使用限制与免责

- 不得用于生成真人肖像、版权角色、品牌代言或任何违法内容。
- 本仓库只整理公开提示词文本与元数据，不托管图片；内容版权归各上游作者。
- 如你是权利人并希望移除内容，请按 [TAKEDOWN.md](./TAKEDOWN.md) 提交，我们会在 72 小时内处理。
