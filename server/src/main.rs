#[tokio::main]
async fn main() {
    let bind = std::env::var("PORT")
        .map(|port| format!("0.0.0.0:{port}"))
        .or_else(|_| std::env::var("BIND"))
        .unwrap_or_else(|_| "127.0.0.1:8787".to_string());
    let router = match server::build_router().await {
        Ok(router) => router,
        Err(error) => {
            eprintln!("{error}");
            std::process::exit(1);
        }
    };
    let listener = tokio::net::TcpListener::bind(&bind).await.expect("bind");
    println!("listening on http://{bind}");
    axum::serve(listener, router).await.expect("serve");
}
