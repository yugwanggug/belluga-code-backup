#!/usr/bin/env node

import { spawn } from "node:child_process";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

const DEFAULT_TARGET =
  (process.env.DATABASE_URL || (() => { throw new Error("DATABASE_URL must be configured"); })());
const sourceUrl = process.env.SOURCE_DATABASE_URL;
const targetUrl = process.env.DATABASE_URL || DEFAULT_TARGET;

function safeDescription(value) {
  try {
    const url = new URL(value);
    return `${url.hostname}:${url.port || "5432"}/${url.pathname.slice(1)}`;
  } catch {
    return "유효하지 않은 주소";
  }
}

function run(command, args) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, { stdio: "inherit" });
    child.on("error", (error) => {
      if (error.code === "ENOENT") {
        reject(new Error(`${command} 명령을 찾을 수 없습니다. postgresql-client를 설치하세요.`));
      } else {
        reject(error);
      }
    });
    child.on("exit", (code, signal) => {
      if (code === 0) resolve();
      else reject(new Error(`${command} 실패 (종료 코드: ${code ?? signal})`));
    });
  });
}

if (!sourceUrl) {
  console.error("SOURCE_DATABASE_URL이 필요합니다. 원본 DB 접속 문자열을 환경변수로 지정하세요.");
  process.exit(1);
}

if (sourceUrl === targetUrl) {
  console.error("원본 DB와 대상 DB 주소가 같습니다. 작업을 중단합니다.");
  process.exit(1);
}

if (process.env.MIGRATION_CONFIRM !== "YES") {
  console.error("이 작업은 대상 DB의 기존 테이블과 데이터를 교체합니다.");
  console.error("확인 후 MIGRATION_CONFIRM=YES를 함께 지정해 다시 실행하세요.");
  process.exit(1);
}

const workDir = await mkdtemp(join(tmpdir(), "vora-migration-"));
const dumpFile = join(workDir, "source.dump");

try {
  console.log(`원본 DB 추출: ${safeDescription(sourceUrl)}`);
  await run("pg_dump", [
    "--format=custom",
    "--no-owner",
    "--no-privileges",
    "--file",
    dumpFile,
    sourceUrl,
  ]);

  console.log(`대상 DB 복원: ${safeDescription(targetUrl)}`);
  await run("pg_restore", [
    "--clean",
    "--if-exists",
    "--no-owner",
    "--no-privileges",
    "--exit-on-error",
    "--dbname",
    targetUrl,
    dumpFile,
  ]);

  console.log("데이터 이전이 완료되었습니다. 앱을 재시작하세요: pm2 restart vora-market");
} catch (error) {
  console.error("데이터 이전 실패:", error instanceof Error ? error.message : error);
  process.exitCode = 1;
} finally {
  await rm(workDir, { recursive: true, force: true });
}