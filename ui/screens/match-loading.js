        if (new URLSearchParams(location.search).has('matchId')) {
          const loading = document.getElementById('matchLoading');
          loading.hidden = false;
          loading.style.display = 'flex';
        }
        window.picRivalsRevealMatchScreen = () => {
          const loading = document.getElementById('matchLoading');
          if (loading) {
            loading.hidden = true;
            loading.style.display = 'none';
          }
        };

        window.picRivalsPictureLoading = (message) => {
          const loading = document.getElementById('matchLoading');
          const status = document.getElementById('matchLoadingStatus');
          if (status) status.textContent = message;
          if (loading) {
            loading.hidden = false;
            loading.style.display = 'flex';
          }
        };
        window.addEventListener('DOMContentLoaded', () => {
          const back = document.getElementById('matchLoadingBack');
          if (new URLSearchParams(location.search).has('matchId') && back) {
            back.hidden = false;
            back.onclick = () => {
              if (typeof saveProgress === 'function') saveProgress();
              if (typeof returnToLobby === 'function') returnToLobby();
            };
          }
        }, {once:true});
