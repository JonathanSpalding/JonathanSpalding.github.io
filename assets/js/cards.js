// Makes the glow on project cards follow the pointer.
document.querySelectorAll('.card').forEach(el=>el.onpointermove=e=>{const b=el.getBoundingClientRect();el.style.setProperty('--x',e.clientX-b.left+'px');el.style.setProperty('--y',e.clientY-b.top+'px')});
