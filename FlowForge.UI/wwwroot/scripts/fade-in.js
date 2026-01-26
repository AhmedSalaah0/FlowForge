document.addEventListener('DOMContentLoaded', function () {
    const cards = document.querySelectorAll('.fade-in');
    let index = 0;

    function showNextCard() {
        if (index < cards.length) {
            cards[index].classList.add('show');
            index++;
            requestAnimationFrame(showNextCard);
        }
    }

    requestAnimationFrame(showNextCard);
});