import { watch } from "node:fs";
import { cp, mkdir, rm } from "node:fs/promises";
import path from "node:path";

const projectRoot = process.cwd();
const packageJson = await Bun.file(path.join(projectRoot, "package.json")).json();
const distRoot = path.join(projectRoot, "dist");
const outDir = path.join(distRoot, packageJson.name);
const isWatchMode = Bun.argv.includes("--watch");

async function build() {
  await rm(distRoot, { recursive: true, force: true });
  await mkdir(outDir, { recursive: true });

  const command = [
    process.execPath,
    "build",
    path.join(projectRoot, "src", "index.ts"),
    `--outfile=${path.join(outDir, "plugin.js")}`,
    "--target=node",
    "--format=cjs",
    "--sourcemap=inline",
  ];

  if (!isWatchMode) {
    command.push("--minify");
  }

  const result = Bun.spawnSync(command, {
    cwd: projectRoot,
    stdout: "inherit",
    stderr: "inherit",
  });

  if (result.exitCode !== 0) {
    throw new Error(`Build failed with exit code ${result.exitCode}`);
  }

  await cp(path.join(projectRoot, "static"), outDir, { recursive: true });

  // OneComme がプラグインを認識するために package.json をコピー（main を plugin.js に修正）
  const deployPackageJson = {
    name: packageJson.name,
    version: packageJson.version,
    description: packageJson.description,
    main: "plugin.js",
    author: packageJson.author,
    license: packageJson.license,
  };
  await Bun.write(
    path.join(outDir, "package.json"),
    JSON.stringify(deployPackageJson, null, 2)
  );

  console.info(`Built plugin to ${outDir}`);
}

await build();

if (isWatchMode) {
  let timeout: ReturnType<typeof setTimeout> | undefined;
  const rebuild = () => {
    if (timeout) {
      clearTimeout(timeout);
    }
    timeout = setTimeout(() => {
      build().catch((error) => {
        console.error(error);
      });
    }, 100);
  };

  watch(path.join(projectRoot, "src"), { recursive: true }, rebuild);
  watch(path.join(projectRoot, "static"), { recursive: true }, rebuild);
  watch(path.join(projectRoot, "package.json"), rebuild);
  watch(path.join(projectRoot, "tsconfig.json"), rebuild);
  console.info("Watching for changes...");
}
