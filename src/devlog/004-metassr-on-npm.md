---
title: "MetaSSR on npm"
description: "How to ship a dynamically linked Rust binary to everyone"
date: 2026-11-29
tags: ["MetaSSR", "OSS", "MetaCall", "npm"]
coverImage: /public/devlog/004-metassr-on-npm.png
---

We're building MetaSSR, a web framework that allows polyglot programming on the backend, meaning you can have a `.js` and a `.py` files on the same backend. More info on my [gsoc 2026 report](https://fahdashour.com/blog/gsoc-2026/).

As a step in [making MetaSSR for everyone](https://fahdashour.com/devlog/003-metassr-for-everyone/) The mission is to deliver a stable, smooth DX; running `npx metassr create my-app` should work. Out of the box.

MetaSSR is dependant on **MetaCall**, the runtime that allows this to happen. MetaSSR written in Rust. MetaCall written in C and loads a bunch of shared libraries. so for everyone to be able to download MetaSSR from npm. Not super easy..

## The problem

MetaCall’s Linux distributable is based on Guix, the GNU package manager, the libraries live under `/gnu/lib`, and needs to be dynamically loaded.

Devs writing web applications in MetaSSR shouldn't worry about downloading MetaCall, The right language loaders (if you download metacall without the Python Loader, you can't use a Python endpoint!), dynamic loading, or wrong RPATH exports. All of this should work out of the box.

The distribution target has to be npm. [Whether you like it or not npm is used as a general purpose package manager](https://x.com/thdxr/status/2122349524714754416), mostly used by web developers. MetaSSR has to be on npm, and I am talking about the CLI, we don't have an actual node package with exported functions to call in your app, like other node-based web frameworks.

We could have shipped a README with twenty steps and `## installation` the thing. However, I would never use such a framework.

## How other programs do it

We already use esbuild. It’s written in Go. How does a Go binary get into npm? By publishing the binary as an npm package, for **each platform**.

Distribute the binary and other dependencies as a tarball an npm package, let's call this one "`@metassr/linux-x64-gnu`", descriping for the user that this tarball is distributed for 1. Linux 2. [AMD x86-64](https://en.wikipedia.org/wiki/X86-64) architecture 3. Using GNU standard library (not [musl](https://en.wikipedia.org/wiki/Musl) for example)

In `package.json`, you would represent those info as metadata:

```json
  "os": [
    "linux"
  ],
  "cpu": [
    "x64"
  ],
  "libc": [
    "glibc"
  ]
```

Those fields are what lets npm choose the right package for the machine. In the metassr package, `@metassr/linux-x64-gnu` is listed as an optional dependency:

```json
"optionalDependencies": {
  "@metassr/linux-x64-gnu": "1.0.0-alpha.2"
}
```

So, when a user executes a command `npm i metassr`, we run a nodejs script that checks if it can download the package that matches the users' system specification. If a user is on Linux, has x64 arch, has glibc; then download the package that we have "`@metassr/linux-x64-gnu`", which is basically, again, a tarball containing everything you need, constructed by the MetaSSR team, so you won't download metacall or any other `.so` library we use by yourself.

That tarball we ship includes everything the binary expects: metassr itself, `libmetacall.so`, the Node/TypeScript/Python loaders, `libnode.so`, `libpython3.14`, the Python standard library, the MetaCall bindings, and esbuild. That's why the package is large, and why the CLI package can stay small.

That’s the trick. esbuild can ship one file. We have to ship the enviroment that file expects. That’s why this post exists.

## Extra: What's inside the tarball

I believe you get the idea by now, but it helps to see the mess ge'd have to let developers do if we don't use that npm apporach. And that kind of explains why we don't have the same (esbuild/biome/rspack/turbopack) generic challenge.

`metassr` is dynamically linked against `libmetacall.so`, and MetaCall `dlopen`s its loaders at runtime. So the tarball has to carry both the link-time library and the runtime plugins:

```
linux-x64-gnu/
├── bin/
│   ├── metassr
│   └── esbuild
├── lib/
│   ├── libmetacall.so
│   ├── libnode_loader.so, libts_loader.so, libpy_loader.so
│   ├── libnode.so.137
│   ├── libpython3.14.so.1.0
│   ├── python3.14/            # Python stdlib
│   └── node_modules/          # MetaCall bindings, espree, ...
├── node/
│   ├── libstdc++.so.6
│   └── libgcc_s.so.1
└── vendor/
    └── bundler/               # esbuild's npm package
```

That’s why the package is large, and why the CLI package can stay small.

## Next Steps

Supporting other platforms, such as macOS on Intel and Apple Silicon. If you try to download MetaSSR from any other environment that we don't support, you will receive this error

```
no MetaSSR runtime available for "Platform":  only linux-x64 (glibc) is published
```

Ultimately we want to support every platform we can, but starting with linux, then MacOS seems optimal.

We also want to introduce a standard way to distribute our work instead of doing all of these gymnastics everytime.
`metacall-toolchain` crate. Mohammed Emad working on it now and we're discussing it. Expect it to be merged soon and to read a devlog about it.
