for (const canvas of document.querySelectorAll('canvas[data-sketch-art]')) {
  const art = canvas.getContext('2d');
  art.scale(canvas.width / 560, canvas.height / 560);
  art.fillStyle = '#ffebd9';
  art.fillRect(0, 0, 560, 560);
  art.fillStyle = '#e4c9ba';
  for (let y = 10; y < 560; y += 18) {
    for (let x = 10; x < 560; x += 18) art.fillRect(x, y, 1.4, 1.4);
  }

  function shape(path, color, width = 8, ink = '#261738') {
    const outline = new Path2D(path);
    art.lineCap = art.lineJoin = 'round';
    art.lineWidth = width;
    art.strokeStyle = ink;
    if (color) {
      art.fillStyle = color;
      art.fill(outline);
    }
    art.stroke(outline);
  }

  shape('M154 444 Q166 390 211 378 Q198 354 221 329 Q238 312 267 324 Q286 290 320 314 Q334 335 327 355 Q350 351 375 372 Q397 388 399 414 Q437 413 455 448 Q391 476 297 471 Q216 475 154 444Z', '#b99bf3');
  shape('M212 382 Q241 361 279 381 M340 411 Q364 421 382 405 M235 440 Q258 450 286 439', null, 4);
  shape('M242 344 Q216 375 225 419 Q254 409 282 371 Q304 359 318 324', '#fe9c58');
  shape('M265 349 Q251 374 253 387 Q278 376 291 350', '#fff186', 5);
  shape('M266 263 Q204 265 187 308 L177 347 Q222 320 249 328Z', '#fa8cc2');
  shape('M321 313 Q341 359 311 394 L280 415 Q289 366 270 350Z', '#fa8cc2');
  shape('M242 316 Q233 263 271 208 Q316 145 417 131 Q412 207 369 264 Q321 326 273 351Z', '#dcff78');
  shape('M348 153 Q368 187 405 194 Q415 162 417 131 Q381 136 348 153Z', '#fa8cc2');
  shape('M243 305 Q267 308 288 341 M296 293 Q327 278 348 254', null, 5);
  shape('M355 220 A29 29 0 1 1 297 220 A29 29 0 1 1 355 220Z', '#a2dfff', 7);
  shape('M315 218 Q320 206 333 208', null, 4);
  shape('M120 204 L143 198 L150 175 L159 196 L180 201 L161 211 L154 232 L145 212Z', '#ffe56b', 5);
  shape('M428 294 L447 286 L454 267 L464 288 L484 295 L465 304 L457 321 L449 304Z', '#ffe56b', 5);
  shape('M216 127 L231 110 M240 157 L260 149 M105 297 L127 301 M398 333 L411 347', null, 5, '#b67bd0');
  shape('M138 350 Q105 384 87 415 M162 375 Q143 394 134 410', null, 6, '#ed7e9d');

  art.fillStyle = '#271738';
  art.font = '900 30px system-ui, sans-serif';
  art.textAlign = 'center';
  art.fillText('_  _  _  _  _  _', 286, 520);
}
