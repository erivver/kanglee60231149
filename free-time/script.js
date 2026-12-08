$(document).ready(function () {
  const stage = $("#stage");
  const poster = $("#poster")[0];
  const riderButton = $("#open-screening")[0];
  const ride = $("#ride")[0];
  const screening = $("#screening")[0];
  const returnButton = $("#close-screening")[0];
  const film = $("#face-video")[0];
  const playbackStatus = $("#playback-status")[0];
  let scene = "poster";
  let approachTimer;
  let playbackTimer;
  let returnTimer;
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

  function fitDesignCanvas() {
    const widthScale = window.innerWidth / 1440;
    const heightScale = window.innerHeight / 900;
    stage[0].style.setProperty("--stage-scale", Math.min(widthScale, heightScale));
    stage[0].style.setProperty("--ride-scale", Math.max(widthScale, heightScale));
  }

  function keepRiding() {
    if (!document.hidden && ride.paused && !ride.error) {
      ride.muted = true;
      ride.play().catch(function () {
        if (ride.paused) $("#poster").removeClass("is-riding");
      });
    }
  }

  $("#ride").on("playing", function () {
    $("#poster").addClass("is-riding");
  }).on("pause error", function () {
    $("#poster").removeClass("is-riding");
  }).one("canplay", keepRiding);

  // 무음 재생을 먼저 요청하고, 브라우저가 막았으면 다음 사용자 입력에서도 재시도합니다.
  ride.muted = true;
  if (!ride.paused && ride.readyState >= 2) $("#poster").addClass("is-riding");
  keepRiding();
  $(document).on("visibilitychange pointerdown keydown", keepRiding);
  $(window).on("pageshow", keepRiding).on("resize", fitDesignCanvas);
  fitDesignCanvas();

  function finishReturn() {
    if (scene !== "returning") return;
    window.clearTimeout(returnTimer);
    poster.inert = false;
    riderButton.focus({ preventScroll: true });
    screening.inert = true;
    screening.setAttribute("aria-hidden", "true");
    stage.removeClass("is-screening is-returning is-approaching");
    scene = "poster";
    keepRiding();
  }

  function fadeBack() {
    if (scene !== "screening") return;
    scene = "returning";
    film.pause();
    window.clearTimeout(approachTimer);
    window.clearTimeout(playbackTimer);
    stage.addClass("is-returning");
    stage.removeClass("is-approaching");
    // 애니메이션 종료 알림이 생략되는 환경에서도 화면을 복구합니다.
    returnTimer = window.setTimeout(finishReturn, 650);
  }

  function reportFilmError() {
    if (scene !== "screening") return;
    playbackStatus.textContent = "정면 영상을 재생할 수 없어요. 압축을 모두 풀고 Chrome 또는 Safari에서 열어 주세요.";
    fadeBack();
  }

  $("#open-screening").on("click", async function () {
    if (scene !== "poster") return;
    scene = "screening";
    playbackStatus.textContent = "";
    stage.addClass("is-intro-complete");
    // 정면 영상의 흰 도입부를 지나 라이더가 선명해지는 프레임에서 연결합니다.
    film.currentTime = 0.84;
    film.muted = false;
    stage.addClass("is-approaching");
    poster.inert = true;
    const approachLead = new Promise(function (resolve) {
      approachTimer = window.setTimeout(resolve, reduceMotion.matches ? 0 : 320);
    });
    playbackTimer = window.setTimeout(reportFilmError, 5000);

    // 확대를 먼저 시작하고, 재생 준비가 끝난 다음 두 영상을 겹쳐 전환합니다.
    try {
      await film.play().catch(function (error) {
        if (scene !== "screening") throw error;
        film.muted = true;
        return film.play();
      });
      await approachLead;
      if (scene !== "screening") return;
      window.clearTimeout(playbackTimer);
      stage.addClass("is-screening");
      screening.inert = false;
      screening.setAttribute("aria-hidden", "false");
      returnButton.focus({ preventScroll: true });
    } catch {
      reportFilmError();
    }
  });

  $("#close-screening").on("click", fadeBack);
  $("#face-video").on("ended", fadeBack).on("error", reportFilmError);
  $("#screening").on("transitionend", function (event) {
    if (event.target === screening && event.originalEvent.propertyName === "opacity") {
      if (scene === "returning") finishReturn();
      if (scene === "screening") stage.removeClass("is-approaching");
    }
  });
});
