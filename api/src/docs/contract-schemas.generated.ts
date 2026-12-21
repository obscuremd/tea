// Generated from contract/api-types.ts by `npm run docs:schemas`. Don’t edit by hand.

export const contractSchemas: Record<string, object> = {
  "AppNotification": {
    "type": "object",
    "properties": {
      "id": {
        "$ref": "#/components/schemas/ID"
      },
      "type": {
        "$ref": "#/components/schemas/NotificationType"
      },
      "actor": {
        "anyOf": [
          {
            "$ref": "#/components/schemas/UserSummary"
          },
          {
            "type": "null"
          }
        ]
      },
      "title": {
        "type": "string"
      },
      "body": {
        "type": "string"
      },
      "thumbnailUrl": {
        "type": [
          "string",
          "null"
        ]
      },
      "postId": {
        "anyOf": [
          {
            "$ref": "#/components/schemas/ID"
          },
          {
            "type": "null"
          }
        ],
        "description": "the post it's about, when there is one (open it on tap)"
      },
      "read": {
        "type": "boolean"
      },
      "createdAt": {
        "$ref": "#/components/schemas/DateString"
      }
    },
    "required": [
      "id",
      "type",
      "actor",
      "title",
      "body",
      "thumbnailUrl",
      "read",
      "createdAt"
    ]
  },
  "AuthResponse": {
    "type": "object",
    "properties": {
      "user": {
        "$ref": "#/components/schemas/User"
      },
      "needsOnboarding": {
        "type": "boolean"
      },
      "accessToken": {
        "type": "string"
      },
      "refreshToken": {
        "type": "string"
      },
      "expiresIn": {
        "type": "number",
        "description": "Seconds until accessToken expires"
      }
    },
    "required": [
      "accessToken",
      "expiresIn",
      "needsOnboarding",
      "refreshToken",
      "user"
    ]
  },
  "AuthTokens": {
    "type": "object",
    "properties": {
      "accessToken": {
        "type": "string"
      },
      "refreshToken": {
        "type": "string"
      },
      "expiresIn": {
        "type": "number",
        "description": "Seconds until accessToken expires"
      }
    },
    "required": [
      "accessToken",
      "refreshToken",
      "expiresIn"
    ]
  },
  "Badge": {
    "type": "object",
    "properties": {
      "rank": {
        "$ref": "#/components/schemas/Rank"
      },
      "pointsRequired": {
        "type": "number"
      },
      "payPerPost": {
        "type": "number"
      },
      "achieved": {
        "type": "boolean"
      }
    },
    "required": [
      "rank",
      "pointsRequired",
      "payPerPost",
      "achieved"
    ]
  },
  "Comment": {
    "type": "object",
    "properties": {
      "id": {
        "$ref": "#/components/schemas/ID"
      },
      "postId": {
        "$ref": "#/components/schemas/ID"
      },
      "parentId": {
        "anyOf": [
          {
            "$ref": "#/components/schemas/ID"
          },
          {
            "type": "null"
          }
        ]
      },
      "author": {
        "$ref": "#/components/schemas/UserSummary"
      },
      "body": {
        "type": "string"
      },
      "likesCount": {
        "type": "number"
      },
      "repliesCount": {
        "type": "number"
      },
      "likedByMe": {
        "type": "boolean"
      },
      "createdAt": {
        "$ref": "#/components/schemas/DateString"
      }
    },
    "required": [
      "id",
      "postId",
      "parentId",
      "author",
      "body",
      "likesCount",
      "repliesCount",
      "likedByMe",
      "createdAt"
    ]
  },
  "Conversation": {
    "type": "object",
    "properties": {
      "id": {
        "$ref": "#/components/schemas/ID"
      },
      "otherUser": {
        "$ref": "#/components/schemas/UserSummary"
      },
      "lastMessage": {
        "type": [
          "string",
          "null"
        ]
      },
      "lastSeenAt": {
        "anyOf": [
          {
            "$ref": "#/components/schemas/DateString"
          },
          {
            "type": "null"
          }
        ]
      },
      "unreadCount": {
        "type": "number"
      },
      "updatedAt": {
        "$ref": "#/components/schemas/DateString"
      }
    },
    "required": [
      "id",
      "otherUser",
      "lastMessage",
      "lastSeenAt",
      "unreadCount",
      "updatedAt"
    ]
  },
  "DateString": {
    "type": "string",
    "description": "ISO-8601 date string, e.g. \"2026-10-15T09:30:00Z\""
  },
  "ID": {
    "type": "string",
    "description": "The Tea API contract: the JSON shapes the API sends and receives.\n\nOne file, used by all three projects, so they can't drift apart:   - api/     (Express) builds responses that match these types   - client/  (Expo app) re-exports them from client/lib/api/types.ts   - web/     (website) imports them from"
  },
  "Media": {
    "type": "object",
    "properties": {
      "id": {
        "$ref": "#/components/schemas/ID"
      },
      "url": {
        "type": "string",
        "description": "image URL, or for video the playable MP4"
      },
      "type": {
        "type": "string",
        "enum": [
          "image",
          "video"
        ]
      },
      "width": {
        "type": "number"
      },
      "height": {
        "type": "number"
      },
      "thumbnailUrl": {
        "type": [
          "string",
          "null"
        ],
        "description": "video only: poster frame shown before playback / in grids"
      },
      "durationSec": {
        "type": [
          "number",
          "null"
        ],
        "description": "video only"
      },
      "status": {
        "type": "string",
        "enum": [
          "processing",
          "ready"
        ],
        "description": "video only. Cloudinary serves videos straight away, so this is always \"ready\" today."
      }
    },
    "required": [
      "id",
      "url",
      "type",
      "width",
      "height"
    ]
  },
  "MediaUploadSignature": {
    "type": "object",
    "properties": {
      "uploadUrl": {
        "type": "string"
      },
      "fields": {
        "type": "object",
        "properties": {
          "api_key": {
            "type": "string"
          },
          "timestamp": {
            "type": "number"
          },
          "signature": {
            "type": "string"
          },
          "folder": {
            "type": "string"
          }
        },
        "required": [
          "api_key",
          "timestamp",
          "signature",
          "folder"
        ]
      }
    },
    "required": [
      "uploadUrl",
      "fields"
    ],
    "description": "POST /media/sign → everything needed to upload one file straight to Cloudinary (the file never passes through the API). POST the file as multipart to `uploadUrl` with these fields, then register the result with POST /media."
  },
  "Message": {
    "type": "object",
    "properties": {
      "id": {
        "$ref": "#/components/schemas/ID"
      },
      "conversationId": {
        "$ref": "#/components/schemas/ID"
      },
      "senderId": {
        "$ref": "#/components/schemas/ID"
      },
      "body": {
        "type": "string"
      },
      "createdAt": {
        "$ref": "#/components/schemas/DateString"
      },
      "readAt": {
        "anyOf": [
          {
            "$ref": "#/components/schemas/DateString"
          },
          {
            "type": "null"
          }
        ]
      }
    },
    "required": [
      "id",
      "conversationId",
      "senderId",
      "body",
      "createdAt",
      "readAt"
    ]
  },
  "NotificationType": {
    "type": "string",
    "enum": [
      "like",
      "reply",
      "comment",
      "follow",
      "points",
      "badge"
    ]
  },
  "Post": {
    "type": "object",
    "properties": {
      "id": {
        "$ref": "#/components/schemas/ID"
      },
      "author": {
        "$ref": "#/components/schemas/UserSummary"
      },
      "caption": {
        "type": "string"
      },
      "media": {
        "type": "array",
        "items": {
          "$ref": "#/components/schemas/Media"
        }
      },
      "taggedUsers": {
        "type": "array",
        "items": {
          "$ref": "#/components/schemas/UserSummary"
        }
      },
      "topics": {
        "type": "array",
        "items": {
          "$ref": "#/components/schemas/Topic"
        },
        "description": "1–3 topics chosen by the author"
      },
      "location": {
        "type": [
          "string",
          "null"
        ]
      },
      "likesCount": {
        "type": "number"
      },
      "commentsCount": {
        "type": "number"
      },
      "likedByMe": {
        "type": "boolean"
      },
      "savedByMe": {
        "type": "boolean",
        "description": "bookmarked; shows up in the profile's \"Saved\" tab"
      },
      "viewsCount": {
        "type": "number",
        "description": "play count, for Shorts (posts whose media is a video)"
      },
      "createdAt": {
        "$ref": "#/components/schemas/DateString"
      }
    },
    "required": [
      "id",
      "author",
      "caption",
      "media",
      "taggedUsers",
      "topics",
      "location",
      "likesCount",
      "commentsCount",
      "likedByMe",
      "savedByMe",
      "createdAt"
    ]
  },
  "Problem": {
    "type": "object",
    "properties": {
      "title": {
        "type": "string"
      },
      "status": {
        "type": "number"
      },
      "detail": {
        "type": "string"
      },
      "code": {
        "type": "string",
        "description": "machine-readable reason, e.g. \"email_unverified\""
      },
      "errors": {
        "type": "object",
        "additionalProperties": {
          "type": "array",
          "items": {
            "type": "string"
          }
        },
        "description": "field → messages, for validation errors"
      }
    },
    "required": [
      "title",
      "status"
    ],
    "description": "Every error the API returns (RFC 7807 \"problem details\")."
  },
  "Rank": {
    "type": "string",
    "enum": [
      "Casual",
      "Contributor",
      "Enthusiast",
      "Legend"
    ]
  },
  "RewardsSummary": {
    "type": "object",
    "properties": {
      "points": {
        "type": "number"
      },
      "rank": {
        "$ref": "#/components/schemas/Rank"
      },
      "nextRank": {
        "anyOf": [
          {
            "$ref": "#/components/schemas/Rank"
          },
          {
            "type": "null"
          }
        ]
      },
      "nextRankPoints": {
        "type": [
          "number",
          "null"
        ]
      },
      "badges": {
        "type": "array",
        "items": {
          "$ref": "#/components/schemas/Badge"
        }
      }
    },
    "required": [
      "points",
      "rank",
      "nextRank",
      "nextRankPoints",
      "badges"
    ]
  },
  "SearchResults": {
    "type": "object",
    "properties": {
      "users": {
        "type": "array",
        "items": {
          "type": "object",
          "properties": {
            "isFollowing": {
              "type": "boolean"
            },
            "id": {
              "$ref": "#/components/schemas/ID"
            },
            "displayName": {
              "type": "string"
            },
            "username": {
              "type": "string"
            },
            "avatarUrl": {
              "type": [
                "string",
                "null"
              ]
            },
            "isVerified": {
              "type": "boolean"
            }
          },
          "required": [
            "avatarUrl",
            "displayName",
            "id",
            "isFollowing",
            "username"
          ]
        }
      },
      "posts": {
        "type": "array",
        "items": {
          "$ref": "#/components/schemas/Post"
        }
      }
    },
    "required": [
      "users",
      "posts"
    ]
  },
  "Story": {
    "type": "object",
    "properties": {
      "id": {
        "$ref": "#/components/schemas/ID"
      },
      "author": {
        "$ref": "#/components/schemas/UserSummary"
      },
      "media": {
        "$ref": "#/components/schemas/Media"
      },
      "caption": {
        "type": "string"
      },
      "createdAt": {
        "$ref": "#/components/schemas/DateString"
      }
    },
    "required": [
      "id",
      "author",
      "media",
      "caption",
      "createdAt"
    ]
  },
  "StoryRing": {
    "type": "object",
    "properties": {
      "user": {
        "$ref": "#/components/schemas/UserSummary"
      },
      "hasUnseen": {
        "type": "boolean"
      }
    },
    "required": [
      "user",
      "hasUnseen"
    ],
    "description": "One circle in the stories row: a user with at least one active story."
  },
  "Topic": {
    "type": "object",
    "properties": {
      "id": {
        "type": "number"
      },
      "name": {
        "type": "string"
      },
      "slug": {
        "type": "string"
      },
      "emoji": {
        "type": "string"
      }
    },
    "required": [
      "id",
      "name",
      "slug",
      "emoji"
    ],
    "description": "A subject like Food or Football. Fixed list from GET /topics."
  },
  "TrendingTopic": {
    "type": "object",
    "properties": {
      "id": {
        "$ref": "#/components/schemas/ID"
      },
      "title": {
        "type": "string"
      },
      "subtitle": {
        "type": "string"
      },
      "thumbnailUrl": {
        "type": [
          "string",
          "null"
        ]
      }
    },
    "required": [
      "id",
      "title",
      "subtitle",
      "thumbnailUrl"
    ]
  },
  "User": {
    "type": "object",
    "properties": {
      "email": {
        "type": "string"
      },
      "phone": {
        "type": [
          "string",
          "null"
        ]
      },
      "bio": {
        "type": [
          "string",
          "null"
        ]
      },
      "location": {
        "type": [
          "string",
          "null"
        ]
      },
      "website": {
        "type": [
          "string",
          "null"
        ]
      },
      "coverUrl": {
        "type": [
          "string",
          "null"
        ]
      },
      "followersCount": {
        "type": "number"
      },
      "followingCount": {
        "type": "number"
      },
      "postsCount": {
        "type": "number"
      },
      "taggedCount": {
        "type": "number"
      },
      "wishlistCount": {
        "type": "number",
        "description": "saved posts (only counted on your own profile)"
      },
      "isFollowing": {
        "type": "boolean"
      },
      "points": {
        "type": "number"
      },
      "rank": {
        "$ref": "#/components/schemas/Rank"
      },
      "id": {
        "$ref": "#/components/schemas/ID"
      },
      "displayName": {
        "type": "string"
      },
      "username": {
        "type": "string"
      },
      "avatarUrl": {
        "type": [
          "string",
          "null"
        ]
      },
      "isVerified": {
        "type": "boolean"
      }
    },
    "required": [
      "avatarUrl",
      "bio",
      "coverUrl",
      "displayName",
      "email",
      "followersCount",
      "followingCount",
      "id",
      "isFollowing",
      "location",
      "phone",
      "points",
      "postsCount",
      "rank",
      "taggedCount",
      "username",
      "website",
      "wishlistCount"
    ]
  },
  "UserSummary": {
    "type": "object",
    "properties": {
      "id": {
        "$ref": "#/components/schemas/ID"
      },
      "displayName": {
        "type": "string"
      },
      "username": {
        "type": "string"
      },
      "avatarUrl": {
        "type": [
          "string",
          "null"
        ]
      },
      "isVerified": {
        "type": "boolean"
      }
    },
    "required": [
      "id",
      "displayName",
      "username",
      "avatarUrl"
    ]
  }
};
