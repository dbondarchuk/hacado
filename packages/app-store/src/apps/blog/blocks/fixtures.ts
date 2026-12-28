import { BlogPost, BlogPostAuthor } from "../models";

const blogPostFixtureAuthor: BlogPostAuthor = {
  type: "custom",
  name: "Jane Smith",
};

export const blogPostsListFixtures: BlogPost[] = [
  {
    _id: "1",
    title: "10 Tips for Better Time Management",
    slug: "blog-post-1",
    isPublished: true,
    publicationDate: new Date("2025-01-12"),
    author: blogPostFixtureAuthor,
    commentsCount: 3,
    content: [
      {
        type: "paragraph",
        content: [
          {
            text: "Managing your time effectively is one of the most important skills you can develop. Whether you're juggling work, family, or personal projects, good time management can help you achieve more and reduce stress.",
          },
        ],
      },
      {
        type: "paragraph",
        content: [
          {
            text: "Here are some key strategies that can help you get started:",
          },
        ],
      },
      {
        type: "list",
        ordered: false,
        listStyleType: "disc",
        indent: 1,
        children: [
          {
            type: "listItem",
            children: [
              {
                type: "paragraph",
                content: [
                  {
                    text: "Plan your day the night before",
                  },
                ],
                indent: 1,
              },
            ],
          },
          {
            type: "listItem",
            children: [
              {
                type: "paragraph",
                content: [
                  {
                    text: "Set clear priorities for your tasks",
                  },
                ],
                indent: 1,
              },
            ],
          },
          {
            type: "listItem",
            children: [
              {
                type: "paragraph",
                content: [
                  {
                    text: "Break large projects into smaller steps",
                  },
                ],
                indent: 1,
              },
            ],
          },
        ],
      },
      {
        type: "quote",
        children: [
          {
            type: "paragraph",
            content: [
              {
                text: "The key is not to prioritize what's on your schedule, but to schedule your priorities.",
              },
            ],
          },
        ],
      },
      {
        type: "paragraph",
        content: [
          {
            text: "To implement these strategies effectively, follow these steps:",
          },
        ],
      },
      {
        type: "list",
        ordered: true,
        listStyleType: "decimal",
        indent: 1,
        children: [
          {
            type: "listItem",
            children: [
              {
                type: "paragraph",
                content: [
                  {
                    text: "Start by identifying your most important goals",
                  },
                ],
                indent: 1,
              },
            ],
          },
          {
            type: "listItem",
            children: [
              {
                type: "paragraph",
                content: [
                  {
                    text: "Create a daily schedule that reflects your priorities",
                  },
                ],
                indent: 1,
              },
            ],
          },
          {
            type: "listItem",
            children: [
              {
                type: "paragraph",
                content: [
                  {
                    text: "Review and adjust your plan regularly",
                  },
                ],
                indent: 1,
              },
            ],
          },
        ],
      },
      {
        type: "paragraph",
        content: [
          {
            text: "Remember, the journey of a thousand miles begins with a single step. Start implementing these tips today!",
          },
        ],
      },
    ],
    tags: ["Productivity", "Lifestyle"],
    featuredImage: "/assets/placeholder/400x200.jpg",
    organizationId: "1",
    appId: "1",
    createdAt: new Date("2025-01-12"),
    updatedAt: new Date("2025-01-12"),
  },
  {
    _id: "2",
    title: "Healthy Morning Routines That Actually Work",
    slug: "blog-post-2",
    isPublished: true,
    publicationDate: new Date("2025-01-11"),
    author: blogPostFixtureAuthor,
    commentsCount: 2,
    content: [
      {
        type: "paragraph",
        content: [
          {
            text: "Starting your day with a solid routine can set the tone for everything that follows. A good morning routine doesn't have to be complicated-it just needs to work for you.",
          },
        ],
      },
      {
        type: "paragraph",
        content: [
          {
            text: "Here are some simple principles that can transform your mornings:",
          },
        ],
      },
      {
        type: "paragraph",
        content: [
          {
            text: "Wake up at the same time every day, even on weekends. This helps regulate your body's internal clock and makes waking up easier over time.",
          },
        ],
      },
      {
        type: "paragraph",
        content: [
          {
            text: "There are several key elements that make a morning routine effective:",
          },
        ],
      },
      {
        type: "list",
        ordered: false,
        listStyleType: "disc",
        indent: 1,
        children: [
          {
            type: "listItem",
            children: [
              {
                type: "paragraph",
                content: [
                  {
                    text: "Hydration first thing in the morning",
                  },
                ],
                indent: 1,
              },
            ],
          },
          {
            type: "listItem",
            children: [
              {
                type: "paragraph",
                content: [
                  {
                    text: "Light exercise or stretching",
                  },
                ],
                indent: 1,
              },
            ],
          },
          {
            type: "listItem",
            children: [
              {
                type: "paragraph",
                content: [
                  {
                    text: "A few minutes of quiet reflection or meditation",
                  },
                ],
                indent: 1,
              },
            ],
          },
        ],
      },
      {
        type: "paragraph",
        content: [
          {
            text: "Remember, the best routine is one you can stick to consistently. Start small and build from there.",
          },
        ],
      },
    ],
    tags: ["Health", "Wellness"],
    featuredImage: "/assets/placeholder/400x200.jpg",
    organizationId: "1",
    appId: "1",
    createdAt: new Date("2025-01-11"),
    updatedAt: new Date("2025-01-11"),
  },
  {
    _id: "3",
    title: "Simple Home Organization Tips",
    slug: "blog-post-3",
    isPublished: true,
    publicationDate: new Date("2025-01-10"),
    author: blogPostFixtureAuthor,
    commentsCount: 1,
    content: [
      {
        type: "paragraph",
        content: [
          {
            text: "A well-organized home can reduce stress and make daily life more enjoyable. You don't need a complete overhaul-small, consistent changes can make a big difference.",
          },
        ],
      },
      {
        type: "paragraph",
        content: [
          {
            text: "The key to successful organization is having a system that works for your lifestyle:",
          },
        ],
      },
      {
        type: "paragraph",
        content: [
          {
            text: "Start with one room or area at a time. Trying to organize everything at once can be overwhelming and lead to giving up.",
          },
        ],
      },
      {
        type: "quote",
        children: [
          {
            type: "paragraph",
            content: [
              {
                text: "A place for everything, and everything in its place. This simple principle can transform your home.",
              },
            ],
          },
        ],
      },
      {
        type: "paragraph",
        content: [
          {
            text: "Key benefits of an organized space include less time spent looking for things, reduced stress, and a more peaceful environment.",
          },
        ],
      },
    ],
    tags: ["Home", "Lifestyle"],
    featuredImage: "/assets/placeholder/400x200.jpg",
    organizationId: "1",
    appId: "1",
    createdAt: new Date("2025-01-10"),
    updatedAt: new Date("2025-01-10"),
  },
  {
    _id: "4",
    title: "Budget-Friendly Meal Planning Ideas",
    slug: "blog-post-4",
    isPublished: true,
    publicationDate: new Date("2025-01-09"),
    author: blogPostFixtureAuthor,
    commentsCount: 0,
    content: [
      {
        type: "paragraph",
        content: [
          {
            text: "Meal planning is one of the best ways to save money and eat healthier. With a little preparation, you can reduce food waste and avoid expensive last-minute takeout.",
          },
        ],
      },
      {
        type: "paragraph",
        content: [
          {
            text: "Break down your meal planning into manageable steps:",
          },
        ],
      },
      {
        type: "list",
        ordered: false,
        listStyleType: "disc",
        indent: 1,
        children: [
          {
            type: "listItem",
            children: [
              {
                type: "paragraph",
                content: [
                  {
                    text: "Plan meals around what's on sale",
                  },
                ],
                indent: 1,
              },
            ],
          },
          {
            type: "listItem",
            children: [
              {
                type: "paragraph",
                content: [
                  {
                    text: "Cook in batches for multiple meals",
                  },
                ],
                indent: 1,
              },
            ],
          },
          {
            type: "listItem",
            children: [
              {
                type: "paragraph",
                content: [
                  {
                    text: "Use versatile ingredients that work in multiple dishes",
                  },
                ],
                indent: 1,
              },
            ],
          },
        ],
      },
      {
        type: "paragraph",
        content: [
          {
            text: "To get started with meal planning, follow these steps:",
          },
        ],
      },
      {
        type: "list",
        ordered: true,
        listStyleType: "decimal",
        indent: 1,
        children: [
          {
            type: "listItem",
            children: [
              {
                type: "paragraph",
                content: [
                  {
                    text: "Choose recipes for the week ahead",
                  },
                ],
                indent: 1,
              },
            ],
          },
          {
            type: "listItem",
            children: [
              {
                type: "paragraph",
                content: [
                  {
                    text: "Make a shopping list based on your meal plan",
                  },
                ],
                indent: 1,
              },
            ],
          },
          {
            type: "listItem",
            children: [
              {
                type: "paragraph",
                content: [
                  {
                    text: "Prep ingredients in advance when possible",
                  },
                ],
                indent: 1,
              },
            ],
          },
        ],
      },
      {
        type: "paragraph",
        content: [
          {
            text: "Remember: meal planning gets easier with practice. Start with planning just a few days at a time!",
          },
        ],
      },
    ],
    tags: ["Cooking", "Budget"],
    featuredImage: "/assets/placeholder/400x200.jpg",
    organizationId: "1",
    appId: "1",
    createdAt: new Date("2025-01-09"),
    updatedAt: new Date("2025-01-09"),
  },
  {
    _id: "5",
    title: "How to Start a Reading Habit",
    slug: "blog-post-5",
    isPublished: true,
    publicationDate: new Date("2025-01-08"),
    author: blogPostFixtureAuthor,
    commentsCount: 5,
    content: [
      {
        type: "paragraph",
        content: [
          {
            text: "Reading regularly can expand your knowledge, reduce stress, and improve your focus. If you want to read more but struggle to find the time, these tips can help you build a sustainable reading habit.",
          },
        ],
      },
      {
        type: "paragraph",
        content: [
          {
            text: "Start with books that genuinely interest you. Don't feel pressured to read what others think you should-choose topics and genres that excite you.",
          },
        ],
      },
      {
        type: "quote",
        children: [
          {
            type: "paragraph",
            content: [
              {
                text: "The more that you read, the more things you will know. The more that you learn, the more places you'll go.",
              },
            ],
          },
        ],
      },
      {
        type: "paragraph",
        content: [
          {
            text: "Key strategies for building a reading habit include setting aside dedicated time each day, carrying a book with you, and joining a book club or reading community for accountability.",
          },
        ],
      },
    ],
    tags: ["Reading", "Self-Improvement"],
    featuredImage: "/assets/placeholder/400x200.jpg",
    organizationId: "1",
    appId: "1",
    createdAt: new Date("2025-01-08"),
    updatedAt: new Date("2025-01-08"),
  },
  {
    _id: "6",
    title: "Easy Ways to Stay Active at Home",
    slug: "blog-post-6",
    isPublished: true,
    publicationDate: new Date("2025-01-07"),
    author: blogPostFixtureAuthor,
    commentsCount: 4,
    content: [
      {
        type: "paragraph",
        content: [
          {
            text: "You don't need a gym membership or expensive equipment to stay active. There are plenty of effective exercises you can do right at home with minimal or no equipment.",
          },
        ],
      },
      {
        type: "paragraph",
        content: [
          {
            text: "Start with simple bodyweight exercises that you can do anywhere:",
          },
        ],
      },
      {
        type: "list",
        ordered: false,
        listStyleType: "disc",
        indent: 1,
        children: [
          {
            type: "listItem",
            children: [
              {
                type: "paragraph",
                content: [
                  {
                    text: "Bodyweight squats and lunges",
                  },
                ],
                indent: 1,
              },
            ],
          },
          {
            type: "listItem",
            children: [
              {
                type: "paragraph",
                content: [
                  {
                    text: "Push-ups and planks",
                  },
                ],
                indent: 1,
              },
            ],
          },
          {
            type: "listItem",
            children: [
              {
                type: "paragraph",
                content: [
                  {
                    text: "Yoga or stretching routines",
                  },
                ],
                indent: 1,
              },
            ],
          },
        ],
      },
      {
        type: "paragraph",
        content: [
          {
            text: "The key is consistency. Even 15-20 minutes of daily movement can make a significant difference in your health and energy levels.",
          },
        ],
      },
    ],
    tags: ["Fitness", "Health"],
    featuredImage: "/assets/placeholder/400x200.jpg",
    organizationId: "1",
    appId: "1",
    createdAt: new Date("2025-01-07"),
    updatedAt: new Date("2025-01-07"),
  },
  {
    _id: "7",
    title: "Travel Planning on a Budget",
    slug: "blog-post-7",
    isPublished: true,
    publicationDate: new Date("2025-01-06"),
    author: blogPostFixtureAuthor,
    commentsCount: 3,
    content: [
      {
        type: "paragraph",
        content: [
          {
            text: "Traveling doesn't have to break the bank. With careful planning and some smart strategies, you can explore new places without spending a fortune.",
          },
        ],
      },
      {
        type: "paragraph",
        content: [
          {
            text: "Start by researching your destination thoroughly. Look for free activities, local markets, and affordable dining options.",
          },
        ],
      },
      {
        type: "paragraph",
        content: [
          {
            text: "To plan a budget-friendly trip, follow these steps:",
          },
        ],
      },
      {
        type: "list",
        ordered: true,
        listStyleType: "decimal",
        indent: 1,
        children: [
          {
            type: "listItem",
            children: [
              {
                type: "paragraph",
                content: [
                  {
                    text: "Set a realistic budget before you start planning",
                  },
                ],
                indent: 1,
              },
            ],
          },
          {
            type: "listItem",
            children: [
              {
                type: "paragraph",
                content: [
                  {
                    text: "Book flights and accommodations in advance",
                  },
                ],
                indent: 1,
              },
            ],
          },
          {
            type: "listItem",
            children: [
              {
                type: "paragraph",
                content: [
                  {
                    text: "Look for package deals and travel during off-peak seasons",
                  },
                ],
                indent: 1,
              },
            ],
          },
        ],
      },
      {
        type: "quote",
        children: [
          {
            type: "paragraph",
            content: [
              {
                text: "Travel is the only thing you buy that makes you richer. Plan wisely and you can see the world without emptying your wallet.",
              },
            ],
          },
        ],
      },
    ],
    tags: ["Travel", "Budget"],
    featuredImage: "/assets/placeholder/400x200.jpg",
    organizationId: "1",
    appId: "1",
    createdAt: new Date("2025-01-06"),
    updatedAt: new Date("2025-01-06"),
  },
  {
    _id: "8",
    title: "Building Better Relationships",
    slug: "blog-post-8",
    isPublished: true,
    publicationDate: new Date("2025-01-05"),
    author: blogPostFixtureAuthor,
    commentsCount: 2,
    content: [
      {
        type: "paragraph",
        content: [
          {
            text: "Strong relationships are the foundation of a happy and fulfilling life. Whether with family, friends, or colleagues, investing in relationships pays dividends in the long run.",
          },
        ],
      },
      {
        type: "paragraph",
        content: [
          {
            text: "Here are some fundamental principles for building better connections:",
          },
        ],
      },
      {
        type: "list",
        ordered: false,
        listStyleType: "disc",
        indent: 1,
        children: [
          {
            type: "listItem",
            children: [
              {
                type: "paragraph",
                content: [
                  {
                    text: "Practice active listening",
                  },
                ],
                indent: 1,
              },
            ],
          },
          {
            type: "listItem",
            children: [
              {
                type: "paragraph",
                content: [
                  {
                    text: "Show genuine interest in others",
                  },
                ],
                indent: 1,
              },
            ],
          },
          {
            type: "listItem",
            children: [
              {
                type: "paragraph",
                content: [
                  {
                    text: "Be reliable and keep your commitments",
                  },
                ],
                indent: 1,
              },
            ],
          },
        ],
      },
      {
        type: "paragraph",
        content: [
          {
            text: "Remember that good relationships require effort from both sides. Communication, respect, and understanding are key to maintaining strong bonds.",
          },
        ],
      },
    ],
    tags: ["Relationships", "Personal Growth"],
    featuredImage: "/assets/placeholder/400x200.jpg",
    organizationId: "1",
    appId: "1",
    createdAt: new Date("2025-01-05"),
    updatedAt: new Date("2025-01-05"),
  },
  {
    _id: "9",
    title: "Mindfulness and Stress Relief",
    slug: "blog-post-9",
    isPublished: true,
    publicationDate: new Date("2025-01-04"),
    author: blogPostFixtureAuthor,
    commentsCount: 11,
    content: [
      {
        type: "paragraph",
        content: [
          {
            text: "In our fast-paced world, stress has become a common part of daily life. Learning to manage stress effectively is crucial for both mental and physical health.",
          },
        ],
      },
      {
        type: "paragraph",
        content: [
          {
            text: "Mindfulness practices can help you stay grounded and reduce anxiety. Here are some effective techniques:",
          },
        ],
      },
      {
        type: "list",
        ordered: true,
        listStyleType: "decimal",
        indent: 1,
        children: [
          {
            type: "listItem",
            children: [
              {
                type: "paragraph",
                content: [
                  {
                    text: "Start with just five minutes of daily meditation",
                  },
                ],
                indent: 1,
              },
            ],
          },
          {
            type: "listItem",
            children: [
              {
                type: "paragraph",
                content: [
                  {
                    text: "Practice deep breathing exercises throughout the day",
                  },
                ],
                indent: 1,
              },
            ],
          },
          {
            type: "listItem",
            children: [
              {
                type: "paragraph",
                content: [
                  {
                    text: "Take regular breaks to check in with yourself",
                  },
                ],
                indent: 1,
              },
            ],
          },
        ],
      },
      {
        type: "quote",
        children: [
          {
            type: "paragraph",
            content: [
              {
                text: "The present moment is the only time over which we have dominion. Practice being fully present.",
              },
            ],
          },
        ],
      },
      {
        type: "paragraph",
        content: [
          {
            text: "Remember that stress management is a skill that improves with practice. Be patient with yourself as you develop these habits.",
          },
        ],
      },
    ],
    tags: ["Wellness", "Mental Health"],
    featuredImage: "/assets/placeholder/400x200.jpg",
    organizationId: "1",
    appId: "1",
    createdAt: new Date("2025-01-04"),
    updatedAt: new Date("2025-01-04"),
  },
  {
    _id: "10",
    title: "Gardening Tips for Beginners",
    slug: "blog-post-10",
    isPublished: true,
    publicationDate: new Date("2025-01-03"),
    author: blogPostFixtureAuthor,
    commentsCount: 10,
    content: [
      {
        type: "paragraph",
        content: [
          {
            text: "Starting a garden can be a rewarding hobby that brings beauty to your space and fresh produce to your table. You don't need a green thumb to get started-just some basic knowledge and patience.",
          },
        ],
      },
      {
        type: "paragraph",
        content: [
          {
            text: "Here are essential practices for successful gardening:",
          },
        ],
      },
      {
        type: "list",
        ordered: false,
        listStyleType: "disc",
        indent: 1,
        children: [
          {
            type: "listItem",
            children: [
              {
                type: "paragraph",
                content: [
                  {
                    text: "Start with easy-to-grow plants",
                  },
                ],
                indent: 1,
              },
            ],
          },
          {
            type: "listItem",
            children: [
              {
                type: "paragraph",
                content: [
                  {
                    text: "Choose the right location with adequate sunlight",
                  },
                ],
                indent: 1,
              },
            ],
          },
          {
            type: "listItem",
            children: [
              {
                type: "paragraph",
                content: [
                  {
                    text: "Water consistently but don't overwater",
                  },
                ],
                indent: 1,
              },
            ],
          },
        ],
      },
      {
        type: "paragraph",
        content: [
          {
            text: "Remember that every gardener learns through experience. Don't be discouraged by setbacks-they're part of the learning process.",
          },
        ],
      },
    ],
    tags: ["Gardening", "Hobbies"],
    featuredImage: "/assets/placeholder/400x200.jpg",
    organizationId: "1",
    appId: "1",
    createdAt: new Date("2025-01-03"),
    updatedAt: new Date("2025-01-03"),
  },
  {
    _id: "11",
    title: "Creative Hobbies to Try This Year",
    slug: "blog-post-11",
    isPublished: true,
    publicationDate: new Date("2025-01-02"),
    author: blogPostFixtureAuthor,
    commentsCount: 7,
    content: [
      {
        type: "paragraph",
        content: [
          {
            text: "Exploring creative hobbies can bring joy, reduce stress, and help you discover new talents. Whether you're looking for a new pastime or want to rekindle an old interest, there's something for everyone.",
          },
        ],
      },
      {
        type: "paragraph",
        content: [
          {
            text: "Creative activities provide numerous benefits:",
          },
        ],
      },
      {
        type: "list",
        ordered: false,
        listStyleType: "disc",
        indent: 1,
        children: [
          {
            type: "listItem",
            children: [
              {
                type: "paragraph",
                content: [
                  {
                    text: "Improved mental well-being and stress relief",
                  },
                ],
                indent: 1,
              },
            ],
          },
          {
            type: "listItem",
            children: [
              {
                type: "paragraph",
                content: [
                  {
                    text: "Enhanced problem-solving skills",
                  },
                ],
                indent: 1,
              },
            ],
          },
          {
            type: "listItem",
            children: [
              {
                type: "paragraph",
                content: [
                  {
                    text: "A sense of accomplishment and pride",
                  },
                ],
                indent: 1,
              },
            ],
          },
        ],
      },
      {
        type: "paragraph",
        content: [
          {
            text: "To get started with a new hobby, follow these steps:",
          },
        ],
      },
      {
        type: "list",
        ordered: true,
        listStyleType: "decimal",
        indent: 1,
        children: [
          {
            type: "listItem",
            children: [
              {
                type: "paragraph",
                content: [
                  {
                    text: "Choose something that genuinely interests you",
                  },
                ],
                indent: 1,
              },
            ],
          },
          {
            type: "listItem",
            children: [
              {
                type: "paragraph",
                content: [
                  {
                    text: "Start with basic supplies and simple projects",
                  },
                ],
                indent: 1,
              },
            ],
          },
          {
            type: "listItem",
            children: [
              {
                type: "paragraph",
                content: [
                  {
                    text: "Set aside regular time to practice",
                  },
                ],
                indent: 1,
              },
            ],
          },
          {
            type: "listItem",
            children: [
              {
                type: "paragraph",
                content: [
                  {
                    text: "Don't be afraid to make mistakes and learn",
                  },
                ],
                indent: 1,
              },
            ],
          },
        ],
      },
      {
        type: "quote",
        children: [
          {
            type: "paragraph",
            content: [
              {
                text: "Creativity is intelligence having fun. Find what brings you joy and make time for it regularly.",
              },
            ],
          },
        ],
      },
    ],
    tags: ["Hobbies", "Creativity"],
    featuredImage: "/assets/placeholder/400x200.jpg",
    organizationId: "1",
    appId: "1",
    createdAt: new Date("2025-01-02"),
    updatedAt: new Date("2025-01-02"),
  },
  {
    _id: "12",
    title: "Sustainable Living Made Simple",
    slug: "blog-post-12",
    isPublished: true,
    publicationDate: new Date("2025-01-01"),
    author: blogPostFixtureAuthor,
    commentsCount: 6,
    content: [
      {
        type: "paragraph",
        content: [
          {
            text: "Living sustainably doesn't have to be complicated or expensive. Small changes in your daily habits can make a significant impact on the environment and often save you money too.",
          },
        ],
      },
      {
        type: "paragraph",
        content: [
          {
            text: "Sustainable living means making choices that reduce your environmental footprint while maintaining a good quality of life.",
          },
        ],
      },
      {
        type: "paragraph",
        content: [
          {
            text: "Here are some key benefits of sustainable practices:",
          },
        ],
      },
      {
        type: "list",
        ordered: false,
        listStyleType: "disc",
        indent: 1,
        children: [
          {
            type: "listItem",
            children: [
              {
                type: "paragraph",
                content: [
                  {
                    text: "Reduced waste and lower costs",
                  },
                ],
                indent: 1,
              },
            ],
          },
          {
            type: "listItem",
            children: [
              {
                type: "paragraph",
                content: [
                  {
                    text: "Better health through cleaner choices",
                  },
                ],
                indent: 1,
              },
            ],
          },
          {
            type: "listItem",
            children: [
              {
                type: "paragraph",
                content: [
                  {
                    text: "A sense of contribution to something larger",
                  },
                ],
                indent: 1,
              },
            ],
          },
        ],
      },
      {
        type: "quote",
        children: [
          {
            type: "paragraph",
            content: [
              {
                text: "We don't need a handful of people doing zero waste perfectly. We need millions of people doing it imperfectly.",
              },
            ],
          },
        ],
      },
      {
        type: "paragraph",
        content: [
          {
            text: "Start with simple swaps like using reusable bags, reducing single-use plastics, and being mindful of energy consumption. Every small action counts.",
          },
        ],
      },
    ],
    tags: ["Sustainability", "Environment"],
    featuredImage: "/assets/placeholder/400x200.jpg",
    organizationId: "1",
    appId: "1",
    createdAt: new Date("2025-01-01"),
    updatedAt: new Date("2025-01-01"),
  },
];
