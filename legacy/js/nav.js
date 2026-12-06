import GameTOD from './main.js';

const navigator = () => {

    document.addEventListener("DOMContentLoaded", function () {

        // active sidebar nav
        let elems = document.querySelectorAll(".sidenav");
        M.Sidenav.init(elems);
        loadNav();

        function loadNav() {
            const xhttp = new XMLHttpRequest();
            xhttp.onreadystatechange = function () {
                if (this.readyState == 4) {
                    if (this.status != 200) return;

                    // Muat daftar tautan menu
                    document.querySelectorAll(".topnav, .sidenav").forEach(function (elm) {
                        elm.innerHTML = xhttp.responseText;
                    });

                    // Daftarkan event listener untuk setiap menu
                    document.querySelectorAll(".sidenav a, .topnav a").forEach(function (elm) {
                        elm.addEventListener("click", function (event) {
                            // Tutup Sidenav
                            let sidenav = document.querySelector(".sidenav");
                            M.Sidenav.getInstance(sidenav).close();

                            // Muat Konten Halaman yg Dipanggil
                            page = event.target.getAttribute("href").substr(1);
                            loadPage(page);

                        });
                    });
                }
            }

            xhttp.open("GET", "nav.html");
            xhttp.send();

        }

        // Load Page Content
        let page = window.location.hash.substr(1);
        if (page == "") page = "home";
        loadPage(page);

        function loadPage(page) {
            const xhttp = new XMLHttpRequest();
            xhttp.onreadystatechange = function () {
                if (this.readyState == 4) {
                    let content = document.querySelector("#body-content");

                    if (this.status == 200) {
                        content.innerHTML = xhttp.responseText;

                        // Initialization
                        $('.modal').modal();
                        $('.materialboxed').materialbox();

                        switch (page) {
                            case 'home':
                                redirect();
                                break;

                            case 'games':
                                GameTOD();
                                break;

                            default:
                                redirect();
                                break;
                        }

                    } else if (this.status == 404) {
                        content.innerHTML =
                            `<p class="mt-5 red-text">Halaman Tidak Ditemukan!!.</p>`;

                    } else {
                        content.innerHTML =
                            `<p class="mt-5 red-text">Upss ... ! , Halaman Tidak Dapat Diakses!.</p>`;

                    }
                }
            }

            xhttp.open("GET", "pages/" + page + ".html", true);
            xhttp.send();
        }

        const redirect = _ => {

            const tagA = document.querySelector('#btn-play');
            if (tagA != null) {
                tagA.addEventListener('click', function (event) {

                    let page = event.target.getAttribute("href").substr(1);
                    loadPage(page);

                });

            } else {

                return false;
            }
        }
    });
}

export default navigator;