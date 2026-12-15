---
title: "AI 用我的 skill 投简历，再也不刷招聘软件"
date: "2026-12-15"
description: "把 job-hunt skill 改成多源投递：用 AI 找岗位、做简历、发邮件，省掉在招聘软件里翻来翻去。"
tags: ["job-hunt", "AI求职"]
categories: ["技术"]
publish: true
---

之前我和朋友拍过两条视频，「高德地图 MCP + 猎聘 CLI」，让你的 Agent 帮你找工作投简历。

![朋友的旧视频封面](/images/articles/job-hunt-skill-evolution/source-video-friend-zisexiaorentou.jpg)

![我的旧视频封面](/images/articles/job-hunt-skill-evolution/source-video-liz-geo-job-hunt.jpg)

起因是，求职党们可能经常在招聘软件上翻来翻去，到怀疑人生，像另一场刷短视频🤡 前几天看到朋友「紫色小人头」的公众号文章，由此启发，把 Skill 再优化了一下。他这里的关键点是：直接让 ChatGPT 找初创公司（肯定包括邮箱地址，例如 career@xxx.com），且把带简历的邮件直接发过去。

如果你正在找实习、找工作，想用 AI 省掉过程中一大堆繁杂的操作，这个 skill 能给你和你的 AI 带来帮助。这周我自己真拿它直投了一波，当天就收到真人回复。

TLDR：[https://github.com/lizliz404/agent-skills/tree/main/skills/job-hunt](https://github.com/lizliz404/agent-skills/tree/main/skills/job-hunt) ，把这个链接给你的 Agent，完事。

前一版 skill 的问题在于，必须要先经过高德地图的地理围栏，并且还锚定猎聘这个单一的平台。现在猎聘只是众多信息源之一（而且猎聘 MCP 现在已经 404 关了），高德地图也只是可选项，总之输入输出，两头都打开。

原本人工的在 BOSS 直聘上，捯饬简历、等平台算法推给 HR 那套流程，现在可以变成 AI 很朴素的工作流：

1、找岗位：哪有好抓的岗位，就去哪抓。实习僧、Bonjour、V2EX、牛客、xboss、官网、公众号、X、即刻…

2、简历：不用在封闭平台填表了。AI 画一份干净的，转成 PDF 格式就行。

3、发信和跟进：让 AI（ChatGPT、Claude、Grok Bot 或 WorkBuddy）连接邮箱收发、处理退信（注意 ChatGPT / Claude 连 Gmail 目前带不上 PDF 附件，把简历挂个公开链接贴正文，或者先存草稿手动拖一下就行；Grok Bot 和 WorkBuddy 能直接带）。

但写完后发现，尴尬的地方在于：已经能把 Agent 玩得很 6 的人，这 skill 价值没那么大。这么有能力大概率早找到工作了。反过来，这方面需求最大的可能是刚上手 WorkBuddy、豆包这类工具的 AI 小白（没有说它们不好用的意思）。所以想着，如何让这个 skill 尽量简单易用呢？

随便一个 AI 客户端，能有 Connectors 连接器，能连上 Gmail、QQ 邮箱中的任何一个，能有联网搜索的能力，最后能有点 Agent 环境，能写代码、画 PDF，足矣。

btw：推荐使用 Gmail，对 Agent 和人都友好，免费、大多 AI 都先支持它、所有人都会用
