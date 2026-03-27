document.addEventListener('DOMContentLoaded', () => {
    const postForm = document.getElementById('postForm');
    const feed = document.getElementById('feed');
    const profileFeed = document.getElementById('profile-feed');
    const filterBtns = document.querySelectorAll('.filter-btn');
    let currentSort = 'newest';
    let currentCategory = '';

    // Fetch and display posts
    const fetchPosts = async () => {
        const isProfile = !!profileFeed;
        const url = isProfile ? '/api/posts/profile' : `/api/posts?sort=${currentSort}&category=${currentCategory}`;
        const response = await fetch(url);
        const posts = await response.json();
        
        const container = isProfile ? profileFeed : feed;
        container.innerHTML = '';

        if (isProfile) {
            document.getElementById('post-count').innerText = `${posts.length} posts`;
            const meRes = await fetch('/api/me');
            const me = await meRes.json();
            document.getElementById('username-display').innerText = me.username;
        }

        posts.forEach(post => {
            const card = document.createElement('div');
            card.className = 'post-card';
            card.innerHTML = `
                <div class="post-header">
                    <div>
                        <span class="post-author">${post.username}</span>
                        <span class="post-category">• ${post.category}</span>
                    </div>
                    ${isProfile ? `<button class="delete-btn" data-id="${post._id}" style="background:none; border:none; cursor:pointer; color:red;">Delete</button>` : ''}
                </div>
                ${post.image ? `<img src="${post.image}" class="post-image" alt="Post Image">` : ''}
                <div class="post-content">
                    <div class="post-actions">
                        <button class="like-btn" data-id="${post._id}">${post.likes.includes(window.userId) ? '❤️' : '🤍'}</button>
                        <span class="like-count">${post.likes.length} likes</span>
                    </div>
                    <div class="post-text">
                        <strong>${post.username}</strong> ${post.content}
                    </div>
                    <div class="post-date">${new Date(post.createdAt).toLocaleDateString()}</div>
                </div>
            `;
            container.appendChild(card);
        });

        // Add event listeners for likes
        document.querySelectorAll('.like-btn').forEach(btn => {
            btn.addEventListener('click', async (e) => {
                const postId = e.target.dataset.id;
                const res = await fetch(`/api/posts/${postId}/like`, { method: 'POST' });
                const data = await res.json();
                e.target.innerText = data.isLiked ? '❤️' : '🤍';
                e.target.nextElementSibling.innerText = `${data.likes} likes`;
            });
        });

        // Add event listeners for delete
        if (isProfile) {
            document.querySelectorAll('.delete-btn').forEach(btn => {
                btn.addEventListener('click', async (e) => {
                    if (confirm('Are you sure you want to delete this post?')) {
                        const postId = e.target.dataset.id;
                        await fetch(`/api/posts/${postId}`, { method: 'DELETE' });
                        fetchPosts();
                    }
                });
            });
        }
    };

    // Get current User ID
    const getUserId = async () => {
        try {
            const res = await fetch('/api/me');
            if (res.ok) {
                const data = await res.json();
                window.userId = data.userId;
            }
        } catch (e) {}
    };

    // Form submission
    if (postForm) {
        postForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            const formData = new FormData(postForm);
            const res = await fetch('/api/posts', {
                method: 'POST',
                body: formData
            });
            if (res.ok) {
                postForm.reset();
                fetchPosts();
            }
        });
    }

    // Filtering and Sorting
    filterBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            if (btn.dataset.sort) {
                currentSort = btn.dataset.sort;
                document.querySelectorAll('[data-sort]').forEach(b => b.classList.remove('active'));
                btn.classList.add('active');
            } else if (btn.dataset.category !== undefined) {
                currentCategory = btn.dataset.category;
                document.querySelectorAll('[data-category]').forEach(b => b.classList.remove('active'));
                btn.classList.add('active');
            }
            fetchPosts();
        });
    });

    getUserId().then(fetchPosts);
});
