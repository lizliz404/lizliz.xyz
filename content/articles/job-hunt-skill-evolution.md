---
title: "AI 用我的 skill 投简历，再也不刷招聘软件"
date: "2026-12-15"
description: "把 job-hunt skill 改成多源投递：用 AI 找岗位、做简历、发邮件，省掉在招聘软件里翻来翻去。"
tags: ["job-hunt", "AI求职"]
categories: ["技术"]
publish: true
---

之前和 @紫色小人头 拍过视频，都是关于「高德地图 MCP + 猎聘 CLI」，让你的 Agent 帮你找工作投简历。

![朋友的旧视频封面](/images/articles/job-hunt-skill-evolution/source-video-friend-zisexiaorentou.jpg)

![我的旧视频封面](/images/articles/job-hunt-skill-evolution/source-video-liz-geo-job-hunt.jpg)

起因是，求职党们可能经常在招聘软件上翻来翻去，到怀疑人生，像另一场刷短视频🤡 前几天看到紫人的公众号文章，由此启发，把 Skill 再优化了一下。他这里的关键点是：直接让 ChatGPT 找初创公司（肯定包括邮箱地址，例如 career@xxx.com），且把带简历的邮件直接发过去。

如果你正在找实习、找工作，想用 AI 省掉过程中一大堆繁杂的操作，这个 skill 能给你和你的 AI 带来帮助。

TLDR：[https://github.com/lizliz404/agent-skills/tree/main/skills/job-hunt](https://github.com/lizliz404/agent-skills/tree/main/skills/job-hunt) ，把这个链接给你的 Agent，完事。

前一版 skill 的问题在于，必须要先经过高德地图的地理围栏，并且还锚定猎聘这个单一的平台。现在猎聘只是众多信息源之一（他们家的这些工具现在已经下了），高德地图也只是可选项，总之输入输出，两头都打开。

原本人工的在 BOSS 直聘上的那套流程：点进去扫一眼 JD，退出来再刷下一条；不会调筛选就一页页往下划，简历没投几份，已读不回攒一屏幕…现在可以变成 AI 很朴素的工作流：

1、找岗位：哪有好抓的岗位，就去哪抓。实习僧、Bonjour、V2EX、牛客、xboss、官网、公众号、X、即刻…（他们不仅会在特别垂直的招聘平台上放自己公司的信息，在公司大本营，如官网的位置，也极可能有相应的信息。至少对初创公司来说，极为适用🥴）

2、简历：不用在封闭平台填表了。AI 画一份干净的，转成 PDF 格式就行。

3、发信和跟进：让 AI（ChatGPT、Claude、Grok Bot 或 WorkBuddy）连接邮箱收发、处理退信。

但写完后发现，尴尬的地方在于：已经能把 Agent 玩得很 6 的人，这 skill 价值没那么大。这么有能力大概率早找到工作了。反过来，这方面需求最大的可能是 AI 小白，刚上手 WorkBuddy / 豆包（没有说不好用的意思）

所以想着，如何让这个 skill 尽量简单易用呢？随便一个 AI 客户端，能有 Connectors 连接器，能连上 Gmail、QQ 邮箱中的任何一个，能有联网搜索的能力，最后能有点 Agent 环境，能写代码、画 PDF，足矣。

本人是已经让 AI 用它投了一波，第二天就收到回复，面试邀请啥的

btw：想沉淀成 skill，是因为过程中踩的坑，可复用的经验知识，想把它们沉淀下来，之后 AI 就更好上手。但随着模型能力越来越强，skill 越来越像锦上添花，我也尽量避免让这些东西反过来变成桎梏。所以在 skill 里，也特别说明了什么时候最好启用，什么时候可以直接直达想要的结果本身。大家在任务时，包括其他任务，也可以注意一下这点。

推荐使用 Gmail，对 Agent 和人都友好，免费、大多 AI 都先支持它、所有人都会用
