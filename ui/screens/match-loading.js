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
