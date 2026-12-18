/**
 * Waku 1.0 の route intent(requestNotFound)を、ページから `return notFound();` で
 * 使えるようにする薄いラッパー。
 *
 * Waku 1.0.0-rc で `unstable_notFound`(例外で処理を打ち切る)が廃止され、
 * `requestNotFound`(意図を記録するだけで処理は続く)に置き換わった。
 * 後続の描画で権限外のデータを出さないよう、呼び出し側は必ず `return` すること。
 */
import { requestNotFound } from 'waku/router/server';

export function notFound(): null {
  requestNotFound();
  return null;
}
