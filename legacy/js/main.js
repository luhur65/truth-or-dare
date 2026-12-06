import sourceText from './source.js';

const getRandomText = _ => sourceText[Math.floor(Math.random() * sourceText.length)];

const play = (configs = {
    'timespeed' : undefined,
    'timeout'   : undefined,
    'htmlText'  : null,
}) => {
    
    //  jangan jalankan games jika attr htmlText = null
    if (configs.htmlText == null) return false;
    
    // disabled button
    $('.playButton').prop('disabled', true);

    // starting & setInterval ( speed = 100 (1ms) )
    const i = setInterval(() => configs.htmlText.innerText = getRandomText()
        , configs.timespeed);

    // stopping & setTimeout ( timeout = 5000 (5s) )
    setTimeout(() => {

        // stop interval
        clearInterval(i);

        // enabled button
        $('.playButton').prop('disabled', false);

    }, configs.timeout);

}

const GameTOD = _ => document.querySelector('.playButton')
                    .addEventListener('click', () => play({
                        'timespeed': 100,
                        'timeout': 5000,
                        'htmlText': document.querySelector('h4.text-randomize'),
                    }));

export default GameTOD;